// 1688 能力的数据快照存储: 搜索、商详、铺货排查

import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import type {Shop1688Product} from './types.js'

const DATA_DIR_NAME = '1688-skill-data'

// 与上游一致: YYYYMMDD_HHMMSS_mmm(本地时间)
export function createDataId(date = new Date()): string {
  const pad = (value: number, length = 2): string => String(value).padStart(length, '0')
  const datePart = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
  const timePart = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `${datePart}_${timePart}_${pad(date.getMilliseconds(), 3)}`
}

function readJsonFile(filePath: string): null | Record<string, unknown> {
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    return null
  }

  return null
}

export interface SearchSnapshotSummary {
  channel: string
  dataId: string
  productCount: number
  query: string
  timestamp: string
}

/**
 * 快照仓库(Repository): 统一管理 1688 能力产生的本地 JSON 数据。
 */
export class Shop1688SnapshotStore {
  private readonly rootDirPath: string

  constructor(rootDirPath: string) {
    this.rootDirPath = rootDirPath
  }

  static fromConfigDir(configDir: string): Shop1688SnapshotStore {
    return new Shop1688SnapshotStore(join(configDir, DATA_DIR_NAME))
  }

  get rootDir(): string {
    return this.rootDirPath
  }

  get searchDir(): string {
    return join(this.rootDirPath, 'products')
  }

  get prodDetailDir(): string {
    return join(this.rootDirPath, 'prod_detail')
  }

  get publishDir(): string {
    return join(this.rootDirPath, 'publish')
  }

  ensureSearchDir(): void {
    mkdirSync(this.searchDir, {recursive: true})
  }

  saveSearchResult(products: Shop1688Product[], query: string, channel: string): string {
    mkdirSync(this.searchDir, {recursive: true})
    const dataId = createDataId()

    const productsMap: Record<string, Record<string, unknown>> = {}
    for (const product of products) {
      const entry: Record<string, unknown> = {
        image: product.image,
        price: product.price,
        title: product.title,
      }
      if (product.stats) entry.stats = product.stats
      productsMap[product.id] = entry
    }

    const payload = {
      channel,
      data_id: dataId,
      products: productsMap,
      query,
      timestamp: new Date().toISOString(),
    }

    writeFileSync(join(this.searchDir, `1688_${dataId}.json`), JSON.stringify(payload, undefined, 2), 'utf8')
    return dataId
  }

  // 读取选品结果中的商品 ID 列表; 未找到返回 null
  loadProductsByDataId(dataId: string): null | string[] {
    const filePath = join(this.searchDir, `1688_${dataId}.json`)
    if (!existsSync(filePath)) return null

    const payload = readJsonFile(filePath)
    if (!payload) return null

    const products = payload.products
    if (products && typeof products === 'object' && !Array.isArray(products)) {
      return Object.keys(products)
    }

    if (Array.isArray(products)) {
      return products
        .map((item) => (item && typeof item === 'object' ? (item as Record<string, unknown>).id : undefined))
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    }

    return []
  }

  // 取最近一次搜索快照, 找不到返回空对象
  loadLatestSearchSnapshot(): Record<string, unknown> {
    if (!existsSync(this.searchDir)) return {}

    const fileNames = readdirSync(this.searchDir)
      .filter((name) => name.startsWith('1688_') && name.endsWith('.json'))
      .sort()
      .reverse()

    for (const fileName of fileNames) {
      const payload = readJsonFile(join(this.searchDir, fileName))
      if (payload) {
        payload._snapshot_file = join(this.searchDir, fileName)
        return payload
      }
    }

    return {}
  }

  // 列出最近的选品快照摘要, 供交互式选择商品来源
  listRecentSearchSnapshots(limit = 5): SearchSnapshotSummary[] {
    if (!existsSync(this.searchDir)) return []

    const fileNames = readdirSync(this.searchDir)
      .filter((name) => name.startsWith('1688_') && name.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, limit)

    const summaries: SearchSnapshotSummary[] = []
    for (const fileName of fileNames) {
      const payload = readJsonFile(join(this.searchDir, fileName))
      if (!payload) continue

      const products = payload.products
      const productCount = Array.isArray(products)
        ? products.length
        : (products && typeof products === 'object' ? Object.keys(products).length : 0)

      summaries.push({
        channel: typeof payload.channel === 'string' ? payload.channel : '',
        dataId:
          typeof payload.data_id === 'string' && payload.data_id
            ? payload.data_id
            : fileName.slice('1688_'.length, -'.json'.length),
        productCount,
        query: typeof payload.query === 'string' ? payload.query : '',
        timestamp: typeof payload.timestamp === 'string' ? payload.timestamp : '',
      })
    }

    return summaries
  }

  saveProductDetails(details: Record<string, Record<string, unknown>>): {dataId: string; filePath: string} {
    mkdirSync(this.prodDetailDir, {recursive: true})
    const dataId = createDataId()
    const filePath = join(this.prodDetailDir, `1688_detail_${dataId}.json`)

    const payload = {
      data_id: dataId,
      detail_count: Object.keys(details).length,
      details,
    }

    writeFileSync(filePath, JSON.stringify(payload, undefined, 2), 'utf8')
    return {dataId, filePath}
  }

  loadProductDetails(dataId: string): null | Record<string, Record<string, unknown>> {
    const payload = readJsonFile(join(this.prodDetailDir, `1688_detail_${dataId}.json`))
    if (!payload) return null

    const details = payload.details
    if (!details || typeof details !== 'object' || Array.isArray(details)) return null

    const normalizedDetails: Record<string, Record<string, unknown>> = {}
    for (const [itemId, item] of Object.entries(details)) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        normalizedDetails[itemId] = item as Record<string, unknown>
      }
    }

    return normalizedDetails
  }

  savePublishSnapshot(payload: Record<string, unknown>): string {
    mkdirSync(this.publishDir, {recursive: true})
    const time = typeof payload.time === 'string' && payload.time ? payload.time : createDataId()
    writeFileSync(
      join(this.publishDir, `1688_${time}.json`),
      JSON.stringify({...payload, time}, undefined, 2),
      'utf8',
    )
    return time
  }
}
