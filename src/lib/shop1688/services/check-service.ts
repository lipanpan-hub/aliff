// 配置状态检查服务: AK、店铺绑定、数据目录

import {maskAk, type Shop1688AkResolver} from '../ak-resolver.js'
import type {Shop1688SnapshotStore} from '../snapshot-store.js'

import type {ShopsService} from './shops-service.js'

export interface CheckRunResult {
  data: Record<string, unknown>
  markdown: string
  ok: boolean
}

export class CheckService {
  private readonly akResolver: Shop1688AkResolver
  private readonly shopsService: ShopsService
  private readonly store: Shop1688SnapshotStore

  constructor(
    akResolver: Shop1688AkResolver,
    shopsService: ShopsService,
    store: Shop1688SnapshotStore,
  ) {
    this.akResolver = akResolver
    this.shopsService = shopsService
    this.store = store
  }

  async checkStatus(): Promise<CheckRunResult> {
    const lines: string[] = []
    let ok = true

    // #region AK
    const akKeys = this.akResolver.readAkKeys()
    const akConfigured = Boolean(akKeys?.akId)
    if (akKeys?.akId) {
      lines.push(`✅ AK 已配置: ${maskAk(akKeys.akId)}`)
    } else {
      lines.push('❌ AK 未配置 — 运行: `aff config set YOUR_AK`')
      ok = false
    }
    // #endregion

    // #region 店铺(仅 AK 正常时查询)
    let shopsCount = 0
    let expiredCount = 0
    if (akConfigured) {
      try {
        const shops = await this.shopsService.listBoundShops()
        shopsCount = shops.length
        expiredCount = shops.filter((shop) => !shop.isAuthorized).length
        if (shopsCount === 0) {
          lines.push('⚠️  店铺未绑定 — 请在 1688 AI版 APP 中绑定店铺')
        } else if (expiredCount > 0) {
          lines.push(`⚠️  ${shopsCount} 个店铺，其中 ${expiredCount} 个授权过期`)
        } else {
          lines.push(`✅ 店铺已绑定: ${shopsCount} 个（全部正常）`)
        }
      } catch (error) {
        lines.push(`⚠️  店铺查询失败: ${(error as Error).message}`)
      }
    }
    // #endregion

    // #region 数据目录
    try {
      this.store.ensureSearchDir()
      lines.push(`✅ 数据目录: ${this.store.searchDir}`)
    } catch (error) {
      lines.push(`❌ 数据目录不可写: ${(error as Error).message}`)
      ok = false
    }
    // #endregion

    const statusIcon = ok ? '✅ 一切正常' : '⚠️  有问题需处理'
    return {
      data: {ak_configured: akConfigured, expired_count: expiredCount, shops_count: shopsCount},
      markdown:
        '## 1688 店铺能力状态检查\n\n' +
        lines.map((line) => `- ${line}`).join('\n') +
        `\n\n**${statusIcon}**`,
      ok,
    }
  }
}
