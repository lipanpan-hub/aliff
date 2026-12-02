// 选品服务: 商品搜索、结果保存、格式化

import {CHANNEL_MAP, getApiChannel, SEARCH_LIMIT, SUPPORTED_CHANNEL_NAMES} from '../constants.js'
import {Shop1688ParamError, Shop1688ServiceError} from '../errors.js'
import type {Shop1688HttpClient} from '../http-client.js'
import type {Shop1688SnapshotStore} from '../snapshot-store.js'
import {isRecord, type Shop1688Product} from '../types.js'

export interface SearchRunResult {
  data: Record<string, unknown>
  dataId: string
  markdown: string
  products: Shop1688Product[]
}

// 小数转百分比, 如 0.857 -> 85.7%; 无值返回 -
function formatRate(value: unknown): string {
  if (value === null || value === undefined) return '-'
  const numericValue = Number(value)
  if (Number.isNaN(numericValue)) return String(value)
  return numericValue <= 1 ? `${(numericValue * 100).toFixed(1)}%` : `${numericValue.toFixed(1)}%`
}

function toProductDict(product: Shop1688Product): Record<string, unknown> {
  const dict: Record<string, unknown> = {
    id: product.id,
    price: product.price,
    title: product.title,
    url: product.url,
  }
  if (product.stats) dict.stats = product.stats
  return dict
}

function formatProductList(products: Shop1688Product[]): string {
  if (products.length === 0) return '未找到符合条件的商品。'

  const lines = [`找到 **${products.length}** 个商品：\n`]
  lines.push('| # | 商品 | 价格 | 30天销量 | 好评率 | 复购率 | 铺货数 | 揽收率 |', '| --- | --- | --- | --- | --- | --- | --- | --- |')

  for (const [index, product] of products.entries()) {
    const stats = product.stats ?? {}
    const sales = stats.last30DaysSales ?? '-'
    const title = product.title.replaceAll('|', String.raw`\|`)
    lines.push(
      `| ${index + 1} | [${title}](${product.url}) | ¥${product.price} ` +
        `| ${sales} | ${formatRate(stats.goodRates)} | ${formatRate(stats.repurchaseRate)} ` +
        `| ${stats.downstreamOffer ?? '-'} | ${formatRate(stats.collectionRate24h)} |`,
    )
  }

  if (products.length > SEARCH_LIMIT) {
    lines.push(`\n*... 还有 ${products.length - SEARCH_LIMIT} 个商品，完整数据见 JSON 输出*`)
  }

  return lines.join('\n')
}

/**
 * 选品服务(门面): 搜索商品并在本地落快照。
 */
export class SearchService {
  private readonly client: Shop1688HttpClient
  private readonly store: Shop1688SnapshotStore

  constructor(client: Shop1688HttpClient, store: Shop1688SnapshotStore) {
    this.client = client
    this.store = store
  }

  async searchProducts(query: string, channel = ''): Promise<Shop1688Product[]> {
    if (channel && !(channel in CHANNEL_MAP)) {
      throw new Shop1688ParamError(
        `不支持的渠道: ${channel}，支持: ${SUPPORTED_CHANNEL_NAMES.join(', ')}`,
      )
    }

    const model = await this.client.post('/1688claw/skill/searchoffer', {
      channel: getApiChannel(channel),
      query,
    })

    const data = model.data
    if (!isRecord(data)) throw new Shop1688ServiceError('搜索结果格式异常，请稍后重试')

    const products: Shop1688Product[] = []
    let index = 0
    for (const [itemId, item] of Object.entries(data)) {
      if (index >= SEARCH_LIMIT) break
      if (!isRecord(item)) continue

      products.push({
        id: itemId,
        image: typeof item.image === 'string' ? item.image : '',
        price: String(item.price ?? '-'),
        stats: isRecord(item.stats) ? item.stats : undefined,
        title: typeof item.title === 'string' && item.title ? item.title : '未知商品',
        url: `https://detail.1688.com/offer/${itemId}.html`,
      })
      index++
    }

    return products
  }

  async searchAndSave(query: string, channel = ''): Promise<SearchRunResult> {
    const products = await this.searchProducts(query, channel)

    if (products.length === 0) {
      return {
        data: {data_id: '', product_count: 0, products: []},
        dataId: '',
        markdown: '未找到商品，请尝试更换关键词。',
        products,
      }
    }

    // 保存归一化后的 channel, 与 API 行为保持一致
    const dataId = this.store.saveSearchResult(products, query, getApiChannel(channel))
    return {
      data: {
        data_id: dataId,
        product_count: products.length,
        products: products.map((product) => toProductDict(product)),
      },
      dataId,
      markdown: formatProductList(products),
      products,
    }
  }
}
