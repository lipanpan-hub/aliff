// AK 配置服务: 校验并写入当前激活的 aliff 配置档案

import {maskAk, validateAk, type AkSource, type Shop1688AkResolver} from '../ak-resolver.js'
import {Shop1688ParamError} from '../errors.js'

export interface ConfigureRunResult {
  data: Record<string, unknown>
  markdown: string
}

export class ConfigureService {
  private readonly akResolver: Shop1688AkResolver

  constructor(akResolver: Shop1688AkResolver) {
    this.akResolver = akResolver
  }

  status(): ConfigureRunResult {
    const current = this.akResolver.readRawAk()
    if (!current) {
      return {
        data: {configured: false},
        markdown: `❌ 尚未配置 AK\n\n运行: \`aff config set YOUR_AK\``,
      }
    }

    const sourceLabel = current.source === 'env' ? '环境变量' : 'aliff 配置档案'
    return {
      data: {configured: true, source: current.source},
      markdown: `✅ AK 已配置: \`${maskAk(current.rawAk)}\`（来源: ${sourceLabel}）`,
    }
  }

  save(rawAk: string): ConfigureRunResult {
    const errorMessage = validateAk(rawAk)
    if (errorMessage) throw new Shop1688ParamError(errorMessage)

    this.akResolver.save(rawAk)
    return {
      data: {configured: true, masked_ak: maskAk(rawAk), source: 'config' as AkSource},
      markdown:
        `✅ AK 已保存: \`${maskAk(rawAk)}\`\n\n` +
        '已写入当前激活的 aliff 配置档案；若环境变量 ALI_1688_AK 已设置，其优先级更高。',
    }
  }
}
