import type {Interfaces} from '@oclif/core'

import {buildNotActivatedNotice} from './license-messages.js'
import {LicenseManager} from './license-manager.js'

// 不需要先激活就能跑的命令: 授权管理自身 + oclif 的内置命令与维护命令
// (维护命令 manifest/readme 是 build/prepack 的一环, 未激活的机器上也要能构建产物)
const LICENSE_EXEMPT_COMMAND_IDS = new Set([
  'autocomplete',
  'autocomplete:script',
  'help',
  'license:activate',
  'license:status',
  'manifest',
  'readme',
  'version',
])

export class LicenseNotActivatedError extends Error {
  constructor(machineCode: string, reason?: string) {
    super(buildNotActivatedNotice(machineCode, reason))
    this.name = 'LicenseNotActivatedError'
  }
}

/**
 * 授权守卫(Facade), 复用 LicenseManager 的判定结果。
 *
 * 校验点刻意分散在三处: init hook(进程入口)、BaseCommand(所有业务命令)、
 * 客户端工厂(数据出口)。目标是让破解者只绕过其中一个点不足以恢复业务能力,
 * 提高改动成本, 而不是承诺无法破解(客户端代码在用户机器上, 不存在绝对防护)。
 */
export class LicenseGuard {
  private readonly licenseManager: LicenseManager

  constructor(licenseManager: LicenseManager) {
    this.licenseManager = licenseManager
  }

  static fromConfig(config: Interfaces.Config): LicenseGuard {
    return new LicenseGuard(LicenseManager.fromConfig(config))
  }

  /** 未激活时抛 LicenseNotActivatedError, 由调用方交给 oclif 统一输出 */
  assertActivated(): void {
    const status = this.licenseManager.getStatus()
    if (!status.activated) {
      throw new LicenseNotActivatedError(status.machineCode, status.reason)
    }
  }

  /** 命令 id 为空(如裸 --help)或属于豁免命令时跳过校验 */
  isExemptCommand(commandId: string | undefined): boolean {
    return commandId === undefined || LICENSE_EXEMPT_COMMAND_IDS.has(commandId)
  }
}
