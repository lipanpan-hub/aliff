// 店铺服务: 查询已绑定的下游店铺

import type {Shop1688HttpClient} from '../http-client.js'
import type {Shop1688Shop} from '../types.js'

export interface ShopStatusResult {
  all: Shop1688Shop[]
  data: Record<string, unknown>
  expired: Shop1688Shop[]
  markdown: string
  valid: Shop1688Shop[]
}

function formatShopList(shops: Shop1688Shop[]): string {
  if (shops.length === 0) return '暂无绑定的店铺。'

  const lines = [`你共绑定了 **${shops.length}** 个店铺：\n`]
  lines.push('| # | 店铺 | 平台 | 状态 | 店铺代码 |', '| --- | --- | --- | --- | --- |')

  for (const [index, shop] of shops.entries()) {
    const status = shop.isAuthorized ? '✅ 正常' : '⚠️ 授权过期'
    const name = shop.name.replaceAll('|', String.raw`\|`)
    const channel = shop.channel.replaceAll('|', String.raw`\|`)
    lines.push(`| ${index + 1} | **${name}** | ${channel} | ${status} | \`${shop.code}\` |`)
  }

  return lines.join('\n')
}

export class ShopsService {
  private readonly client: Shop1688HttpClient

  constructor(client: Shop1688HttpClient) {
    this.client = client
  }

  async listBoundShops(): Promise<Shop1688Shop[]> {
    const model = await this.client.post('/1688claw/skill/searchshop', {})
    const shopsData = model.data
    if (!Array.isArray(shopsData)) return []

    const shops: Shop1688Shop[] = []
    for (const item of shopsData) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const shop = item as Record<string, unknown>
      shops.push({
        channel: typeof shop.channel === 'string' ? shop.channel : '',
        code: typeof shop.shopCode === 'string' ? shop.shopCode : '',
        isAuthorized: !(shop.toolExpired === true || shop.shopExpired === true),
        name: typeof shop.shopName === 'string' && shop.shopName ? shop.shopName : '未知店铺',
      })
    }

    return shops
  }

  async checkShopStatus(): Promise<ShopStatusResult> {
    const allShops = await this.listBoundShops()
    const validShops = allShops.filter((shop) => shop.isAuthorized)
    const expiredShops = allShops.filter((shop) => !shop.isAuthorized)

    return {
      all: allShops,
      data: {
        expired_count: expiredShops.length,
        shops: allShops.map((shop) => ({
          channel: shop.channel,
          code: shop.code,
          is_authorized: shop.isAuthorized,
          name: shop.name,
        })),
        total: allShops.length,
        valid_count: validShops.length,
      },
      expired: expiredShops,
      markdown: formatShopList(allShops),
      valid: validShops,
    }
  }
}
