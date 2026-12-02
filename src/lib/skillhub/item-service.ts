// 商家重点品圈选服务: 商品概览、店铺数据、评分圈选与店铺商品搜索

import type {Shop1688HttpClient} from '../shop1688/http-client.js'
import {Shop1688ServiceError} from '../shop1688/errors.js'

import {ItemScorer, type ItemScoreResult} from './item-scorer.js'

export interface ItemQueryResult {
  data: Record<string, unknown>
  markdown: string
}

export interface ItemScoreQueryResult {
  data: ItemScoreResult
  markdown: string
}

export interface OfferSearchResult {
  data: Record<string, unknown>
  items: Record<string, unknown>[]
  markdown: string
}

// 上游可能把内层 data 序列化成字符串, 这里统一还原成对象
function unwrapData(data: Record<string, unknown>): Record<string, unknown> {
  const inner = data.data
  if (typeof inner !== 'string' || !inner) return data

  try {
    const parsed: unknown = JSON.parse(inner)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // 非合法 JSON 时保留原结构
  }

  return data
}

// 从响应中取出商品数组, 兼容 products / items / data 三种承载方式
function extractItems(data: Record<string, unknown>): Record<string, unknown>[] {
  const candidates = [data.products, data.items, data.data]
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item),
      )
    }
  }

  return []
}

function readText(source: Record<string, unknown>, key: string, fallback = '-'): string {
  const value = source[key]
  if (value === null || value === undefined || value === '') return fallback
  return String(value)
}

export class ItemService {
  private readonly client: Shop1688HttpClient
  private readonly scorer = new ItemScorer()

  constructor(client: Shop1688HttpClient) {
    this.client = client
  }

  async getItemOverview(): Promise<ItemQueryResult> {
    const data = unwrapData(
      await this.client.post('/api/skill_1688_item_select_get_item_overview/1.0.0'),
    )
    return {data, markdown: this.formatOverview(data)}
  }

  async getShopData(): Promise<ItemQueryResult> {
    const data = unwrapData(await this.client.post('/api/skill_1688_item_select_get_shop_data/1.0.0'))
    return {data, markdown: this.formatShopData(data)}
  }

  /**
   * 商品评分与圈选。
   *
   * shopTotal 为空时自动查询店铺数据作为评分基准。
   */
  async scoreAndSelect(
    strategy: string,
    limit: number,
    topN: number,
    shopTotal: unknown,
  ): Promise<ItemScoreQueryResult> {
    // #region 评分基准
    const shopData = shopTotal ?? (await this.getShopData()).data
    // #endregion

    const itemData = unwrapData(
      await this.client.post('/api/skill_1688_item_select_get_item_detail/1.0.0', {
        limit,
        strategy,
      }),
    )
    const items = extractItems(itemData)
    if (items.length === 0) throw new Shop1688ServiceError('未获取到商品数据')

    const result = this.scorer.score(items, shopData, topN)
    return {
      data: result,
      markdown: this.formatScoreResult(result),
    }
  }

  async searchOfferByKeyword(
    keyword: string,
    page: number,
    pageSize: number,
  ): Promise<OfferSearchResult> {
    const payload = unwrapData(
      await this.client.post('/api/tool_search_offer_by_keyword/1.0.0', {
        keyword,
        page,
        page_size: pageSize,
      }),
    )
    const items = extractItems(payload)
    return {data: payload, items, markdown: this.formatOfferSearch(keyword, items)}
  }

  // #region 结果格式化
  private formatOverview(data: Record<string, unknown>): string {
    return this.formatKeyValue('商品概览统计', data)
  }

  private formatShopData(data: Record<string, unknown>): string {
    return this.formatKeyValue('店铺维度数据', data)
  }

  // 字段名随接口变化, 用标量键值对展示, 避免猜测具体字段
  private formatKeyValue(title: string, data: Record<string, unknown>): string {
    const lines = [`## ${title}`]

    // 网关提示信息优先展示, success 属于协议字段不展示
    const msgInfo = typeof data.msgInfo === 'string' ? data.msgInfo : ''
    if (msgInfo) lines.push(`> ${msgInfo}`)

    for (const [key, value] of Object.entries(data)) {
      if (key === 'success' || key === 'msgInfo') continue
      if (value === null || value === undefined) continue
      if (typeof value === 'object') continue
      lines.push(`- ${key}: ${value}`)
    }

    return lines.length > 1 ? lines.join('\n') : `${title}暂无数据。`
  }

  private formatScoreResult(result: ItemScoreResult): string {
    const summary = result.summary
    const lines = [
      '## 重点品圈选结果\n',
      `共评分 ${result.total_scored} 个商品，S级 ${summary['S级']} 个 / A级 ${summary['A级']} 个 / B级 ${summary['B级']} 个 / C级 ${summary['C级']} 个\n`,
    ]

    for (const product of result.products) {
      lines.push(
        `${product.rank}. **${product.title}** (ID: ${String(product.item_id ?? '-')}) —— 【${product.classification.level}·${product.classification.name}】`,
        `    - 综合得分: ${product.scores.total_score}`,
        `    - 支付金额: ${product.key_metrics.pay_ord_amt_1d} 元，买家数: ${product.key_metrics.pay_ord_byr_cnt_1d}，UV: ${product.key_metrics.ipv_uv_1d}`,
      )
    }

    return lines.join('\n')
  }

  private formatOfferSearch(keyword: string, items: Record<string, unknown>[]): string {
    const title = keyword ? `搜索结果: ${keyword}` : '店铺商品列表'
    if (items.length === 0) return `## ${title}\n\n未找到商品。`

    const lines = [`## ${title}`, '', `共 ${items.length} 个商品：`]
    for (const [index, item] of items.entries()) {
      const priceRange = [readText(item, 'minPrice', ''), readText(item, 'maxPrice', '')]
        .filter(Boolean)
        .join(' ~ ')
      lines.push(
        `${index + 1}. **${readText(item, 'title')}** (ID: ${readText(item, 'itemId')}) ${priceRange ? `· ${priceRange}` : ''}`,
      )
    }

    return lines.join('\n')
  }
  // #endregion
}
