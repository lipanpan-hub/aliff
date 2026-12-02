// 1688 AK 解析与持久化: 环境变量优先, 其次当前激活的 aliff 配置档案

import {ToolConfigManager} from '../config/index.js'

import {Shop1688ParamError} from './errors.js'
import type {AkKeys} from './types.js'

export type AkSource = 'config' | 'env'

export interface RawAkResult {
  rawAk: string
  source: AkSource
}

/**
 * 从原始输入中拆分 AccessKeyID 与 AccessKeySecret。
 *
 * 上游 AK 可能是 base64(url-safe) 编码后的 "secret(32位)+id"。
 */
export function extractAkKeys(rawInput: string): AkKeys | null {
  let normalizedInput = rawInput

  try {
    const decoded = Buffer.from(rawInput, 'base64url').toString('utf8')
    // 解码出现替换字符说明原文并非合法 base64, 回退到按长度切分
    if (decoded && !decoded.includes('\uFFFD')) normalizedInput = decoded
  } catch {
    // 忽略解码失败, 继续按明文处理
  }

  if (!normalizedInput || normalizedInput.length < 32) return null

  return {
    akId: normalizedInput.slice(32),
    akSecret: normalizedInput.slice(0, 32),
  }
}

// 校验明文 AK 格式, 返回错误信息; 合法时返回 null
export function validateAk(rawAk: string): null | string {
  if (!rawAk) return 'AK 不能为空'
  if (rawAk.length < 32) return `AK 长度不足（当前 ${rawAk.length}，需要至少 32 位）`

  const allowedCharacters = new Set(
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-=',
  )
  for (const character of rawAk) {
    if (!allowedCharacters.has(character)) return 'AK 包含非法字符'
  }

  return null
}

export function maskAk(rawAk: string): string {
  return rawAk.length >= 8 ? `${rawAk.slice(0, 4)}****${rawAk.slice(-4)}` : '****'
}

/**
 * AK 解析器(适配器): 统一环境变量与 aliff 配置两种来源。
 */
export class Shop1688AkResolver {
  private readonly configManager: ToolConfigManager

  constructor(configManager: ToolConfigManager) {
    this.configManager = configManager
  }

  static fromConfigDir(configDir: string): Shop1688AkResolver {
    return new Shop1688AkResolver(ToolConfigManager.fromConfigDir(configDir))
  }

  // 读取原始 AK, 环境变量优先
  readRawAk(): null | RawAkResult {
    const envAk = process.env.ALI_1688_AK
    if (envAk) return {rawAk: envAk, source: 'env'}

    const profile = this.configManager.getCurrentProfile()
    const profileAk = profile?.shop1688Ak
    if (typeof profileAk === 'string' && profileAk.trim()) {
      return {rawAk: profileAk.trim(), source: 'config'}
    }

    return null
  }

  readAkKeys(): AkKeys | null {
    const rawAkResult = this.readRawAk()
    return rawAkResult ? extractAkKeys(rawAkResult.rawAk) : null
  }

  // 写入当前激活配置档案
  save(rawAk: string): void {
    this.configManager.ensureConfig()
    const currentProfile = this.configManager.getCurrentProfile()
    if (!currentProfile) {
      throw new Shop1688ParamError(
        '配置文件中没有任何配置档案, 请先执行 config switch 创建档案后再配置 AK',
      )
    }

    this.configManager.upsertProfile({...currentProfile, shop1688Ak: rawAk})
  }
}
