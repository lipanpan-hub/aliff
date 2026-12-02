import {Flags} from '@oclif/core'

import {SUPPORTED_ITEM_STRATEGIES} from '../../lib/skillhub/constants.js'
import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class ItemScore extends SkillhubCommand {
  static hiddenAliases = ['isc', 'pick']
  static description = '按五维评分圈选重点运营商品'
  static examples = [
    '<%= config.bin %> <%= command.id %> --top-n 3',
    '<%= config.bin %> <%= command.id %> --strategy all --limit 200 --top-n 5',
  ]

  static flags = {
    limit: Flags.integer({default: 100, description: '获取商品数量上限'}),
    strategy: Flags.string({
      default: 'comprehensive',
      description: '查询策略: comprehensive(综合) / sales(按销售额) / all(全部商品)',
      options: [...SUPPORTED_ITEM_STRATEGIES],
    }),
    'shop-total': Flags.string({description: '店铺维度数据 JSON；省略时自动查询店铺数据'}),
    'top-n': Flags.integer({default: 10, description: '输出排名前 N 的商品'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(ItemScore)
    const services = this.createServices()
    this.requireAk(services)

    const shopTotal = flags['shop-total'] ? this.parseShopTotal(flags['shop-total']) : undefined

    const result = await services.item.scoreAndSelect(
      flags.strategy,
      flags.limit,
      flags['top-n'],
      shopTotal,
    )
    this.log(result.markdown)
    return result.data
  }

  private parseShopTotal(rawShopTotal: string): Record<string, unknown> {
    try {
      const parsed: unknown = JSON.parse(rawShopTotal)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      // 下面统一报参数错误
    }

    this.error('--shop-total 必须是合法的 JSON 对象，通常无需手动传入')
  }
}
