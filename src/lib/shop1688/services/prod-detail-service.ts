// 商品详情服务: 获取详情并保存 / 按 data_id 回读

import {Shop1688ParamError, Shop1688ServiceError} from '../errors.js'
import type {Shop1688HttpClient} from '../http-client.js'
import type {Shop1688SnapshotStore} from '../snapshot-store.js'
import {isRecord} from '../types.js'

export interface ProductDetailRunResult {
  data: Record<string, unknown>
  markdown: string
}

export class ProdDetailService {
  private readonly client: Shop1688HttpClient
  private readonly store: Shop1688SnapshotStore

  constructor(client: Shop1688HttpClient, store: Shop1688SnapshotStore) {
    this.client = client
    this.store = store
  }

  async getProductDetails(itemIds: string[]): Promise<Record<string, Record<string, unknown>>> {
    const cleanedItemIds = itemIds.map((itemId) => String(itemId).trim()).filter(Boolean)
    if (cleanedItemIds.length === 0) throw new Shop1688ParamError('至少提供一个有效的 item_id')

    const model = await this.client.post('/1688claw/skill/workflow', {
      bizParams: {item_id: cleanedItemIds},
      code: 'offer_detail',
    })

    const bizData = model.bizData
    if (!isRecord(bizData)) throw new Shop1688ServiceError('商品详情结果格式异常，请稍后重试')

    const details: Record<string, Record<string, unknown>> = {}
    for (const [itemId, item] of Object.entries(bizData)) {
      const normalizedItemId = itemId.trim()
      if (!normalizedItemId || !isRecord(item)) continue
      details[normalizedItemId] = item
    }

    return details
  }

  async fetchAndSave(itemIds: string[]): Promise<ProductDetailRunResult> {
    const cleanedItemIds = itemIds.map((itemId) => String(itemId).trim()).filter(Boolean)
    const details = await this.getProductDetails(cleanedItemIds)

    if (Object.keys(details).length === 0) {
      return {
        data: {data_id: '', detail_count: 0, details: {}},
        markdown: '未获取到商品详情，请检查 item_id 是否正确。',
      }
    }

    const {dataId, filePath} = this.store.saveProductDetails(details)
    return {
      // 首次抓取不回传完整商详, 避免大文本直接进入上下文
      data: {data_id: dataId, detail_count: Object.keys(details).length, details: {}},
      markdown: `已保存 **${Object.keys(details).length}** 个商品详情，保存地址：\`${filePath}\`。`,
    }
  }

  loadResult(dataId: string, itemIds: string[] = []): ProductDetailRunResult {
    const details = this.store.loadProductDetails(dataId)
    if (!details) {
      return {
        data: {data_id: dataId, detail_count: 0, details: {}},
        markdown: `❌ 未找到 data_id=\`${dataId}\` 对应的商品详情，请先执行 \`prod-detail\` 获取新的 data_id。`,
      }
    }

    const wantedItemIds = new Set(itemIds.map((itemId) => String(itemId).trim()).filter(Boolean))
    const selectedDetails =
      wantedItemIds.size === 0
        ? details
        : Object.fromEntries(Object.entries(details).filter(([itemId]) => wantedItemIds.has(itemId)))

    const detailCount = Object.keys(selectedDetails).length
    return {
      data: {data_id: dataId, detail_count: detailCount, details: selectedDetails},
      markdown:
        detailCount === 0
          ? `未在 data_id=\`${dataId}\` 中找到匹配的商品详情。`
          : `已读取 data_id=\`${dataId}\` 中的 **${detailCount}** 个商品详情。`,
    }
  }
}
