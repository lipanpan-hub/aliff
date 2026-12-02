import type {Interfaces} from '@oclif/core'

import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'

import {verifyCanonical} from './ed25519-verify.js'
import {ACTIVATE_MESSAGES, expiredReason, LICENSE_REASONS} from './license-messages.js'
import {canonicalizeLicensePayload, type LicenseFile, type LicensePayload, normalizeMachineCode} from './license-payload.js'
import {getMachineCode} from './machine-fingerprint.js'
import {LICENSE_PUBLIC_KEY_PEM} from './public-key.js'

export interface LicenseActivateResult {
  message: string
  ok: boolean
}

export interface LicenseStatus {
  activated: boolean
  machineCode: string
  payload?: LicensePayload
  reason?: string
}

/**
 * license 校验门面(Facade)。
 *
 * 对上层(init hook / license 命令)屏蔽"读文件、验签名、比对机器码"这几件事的细节,
 * 只暴露 getStatus / activate 两个入口; 验签逻辑(checkLicenseFile)被两者共用, 保证
 * "判断是否已激活"与"激活时的校验"永远走同一套标准。
 */
export class LicenseManager {
  private readonly licensePath: string
  private readonly productId: string

  constructor(licensePath: string, productId: string) {
    this.licensePath = licensePath
    this.productId = productId
  }

  // 产品标识取自 oclif 的 dirname(package.json 的 oclif.dirname), 与 lic issue -p 签发时一致
  static fromConfig(config: Interfaces.Config): LicenseManager {
    return new LicenseManager(join(config.configDir, 'license.lic'), config.dirname)
  }

  /**
   * 激活: 校验来源 license 文件有效后, 原样落盘到配置目录, 成为本机的激活凭证。
   */
  activate(sourceLicensePath: string): LicenseActivateResult {
    const machineCode = getMachineCode()

    let licenseFile: LicenseFile
    try {
      licenseFile = JSON.parse(readFileSync(sourceLicensePath, 'utf8')) as LicenseFile
    } catch {
      return {message: LICENSE_REASONS.fileCorrupted, ok: false}
    }

    const status = this.checkLicenseFile(licenseFile, machineCode)
    if (!status.activated) {
      return {message: status.reason ?? ACTIVATE_MESSAGES.failed, ok: false}
    }

    const dir = dirname(this.licensePath)
    if (!existsSync(dir)) mkdirSync(dir, {recursive: true})
    writeFileSync(this.licensePath, JSON.stringify(licenseFile, null, 2), 'utf8')
    return {message: ACTIVATE_MESSAGES.success, ok: true}
  }

  getLicensePath(): string {
    return this.licensePath
  }

  getStatus(): LicenseStatus {
    const machineCode = getMachineCode()
    if (!existsSync(this.licensePath)) {
      return {activated: false, machineCode, reason: LICENSE_REASONS.notActivated}
    }

    let licenseFile: LicenseFile
    try {
      licenseFile = JSON.parse(readFileSync(this.licensePath, 'utf8')) as LicenseFile
    } catch {
      return {activated: false, machineCode, reason: LICENSE_REASONS.fileCorrupted}
    }

    return this.checkLicenseFile(licenseFile, machineCode)
  }

  // 验签 + 产品标识 + 机器码三项校验, 供 getStatus/activate 共用
  private checkLicenseFile(licenseFile: LicenseFile, machineCode: string): LicenseStatus {
    const isSignatureValid = verifyCanonical(
      canonicalizeLicensePayload(licenseFile.payload),
      licenseFile.signature,
      LICENSE_PUBLIC_KEY_PEM,
    )
    if (!isSignatureValid) {
      return {activated: false, machineCode, reason: LICENSE_REASONS.signatureInvalid}
    }

    if (licenseFile.payload.product !== this.productId) {
      return {activated: false, machineCode, payload: licenseFile.payload, reason: LICENSE_REASONS.productMismatch}
    }

    // 签发时与校验时各自对机器码做同一规则的规范化, 容忍格式(大小写/分隔符)差异
    if (normalizeMachineCode(licenseFile.payload.machineCode) !== normalizeMachineCode(machineCode)) {
      return {activated: false, machineCode, payload: licenseFile.payload, reason: LICENSE_REASONS.machineMismatch}
    }

    // 签名有效不等于授权有效: 带过期时间的 license 到期后一律拒绝(包括激活时)
    const expiresAt = licenseFile.payload.expiresAt
    if (expiresAt && (Date.now() >= Date.parse(expiresAt))) {
      return {activated: false, machineCode, payload: licenseFile.payload, reason: expiredReason(expiresAt)}
    }

    return {activated: true, machineCode, payload: licenseFile.payload}
  }
}
