/* eslint-disable max-lines -- 完整承载上游 shop_daily 分析算法，拆分只会增加跨文件心智负担 */
// 店铺经营日报服务: 接口取数 + 商机联动 + 搜品推荐

import {Shop1688ServiceError} from '../errors.js'
import type {Shop1688HttpClient} from '../http-client.js'
import type {Shop1688SnapshotStore} from '../snapshot-store.js'
import {isRecord, pickNonEmpty} from '../types.js'

import type {OpportunitiesService} from './opportunities-service.js'
import type {SearchService} from './search-service.js'
import type {ShopsService} from './shops-service.js'
import type {TrendService} from './trend-service.js'

// #region 常量表
const CHANNEL_LABELS: Record<string, string> = {
  douyin: '抖音',
  pinduoduo: '拼多多',
  taobao: '淘宝',
  thyny: '淘宝',
  xiaohongshu: '小红书',
}

const CHANNEL_ALIASES: Record<string, string> = {
  douyin: 'douyin',
  pdd: 'pinduoduo',
  pinduoduo: 'pinduoduo',
  taobao: 'taobao',
  thyny: 'taobao',
  xhs: 'xiaohongshu',
  xiaohongshu: 'xiaohongshu',
  拼多多: 'pinduoduo',
  淘宝: 'taobao',
  抖音: 'douyin',
  小红书: 'xiaohongshu',
}

const CHANNEL_KEYS = ['channel', 'channel_name', 'platform', 'name']
const GMV_DAY_KEYS = ['gmv_1', 'gmv1', 'yesterday_gmv', 'day_gmv', '店铺GMV']
const GMV_7D_KEYS = ['gmv_7', 'gmv7', 'seven_day_gmv', 'week_gmv']
const GMV_KEYS = [
  ...GMV_DAY_KEYS,
  ...GMV_7D_KEYS,
  'gmv',
  'trade_gmv',
  'pay_gmv',
  'amount',
  'value',
]
const QTY_DAY_KEYS = ['qty_1', 'qty1', 'active_qty_1', 'active_item_count_1', '昨日动销商品数']
const QTY_7D_KEYS = ['qty_7', 'qty7', 'active_qty_7', 'active_item_count_7', '近7日动销商品数']
const DOD_KEYS = ['gmv_dod_pct', 'dod_pct', 'day_on_day', 'day_pct', 'dod', 'daily_growth']
const WOW_KEYS = ['gmv_wow_pct', 'wow_pct', 'week_on_week', 'week_pct', 'wow', 'weekly_growth']

const CATEGORY_KEYS = [
  'low_sales_category',
  'lowSaleCategory',
  'lowest_sales_category',
  'lowestSaleCategory',
  'category',
  'category_name',
  'cateName',
]
const QUERY_KEYS = [
  'opportunity_queries',
  'query_list',
  'queries',
  'keywords',
  'keyword_list',
  'hot_queries',
  'opportunity_keywords',
]
const TREND_KEYS = ['search_heat_trend', 'searchTrend', 'trend', 'trend_pct', 'heat_trend']
const COMPETITION_KEYS = ['competition', 'competition_level', 'competition_degree', 'competeLevel']
const PRICE_KEYS = [
  'price_band_opportunity',
  'price_band',
  'price_range',
  'priceOpportunity',
  'price_opportunity',
]

const CHANNEL_PROFILES: Record<string, string> = {
  douyin: '内容驱动强、适合场景化和短视频演示型商品',
  pinduoduo: '价格敏感、偏爆款与高性价比商品',
  taobao: '搜索需求稳定、适合标准化类目长期承接',
  xiaohongshu: '种草心智强、适合颜值化和生活方式表达型商品',
}

const QUERY_HINTS: Record<string, string[]> = {
  douyin: ['神器', '爆款', '创意', '可视', '桌面', '改造', '便携', '场景'],
  pinduoduo: ['家用', '大容量', '平价', '宿舍', '实用', '组合', '收纳箱', '置物架'],
  taobao: ['收纳', '分类', '分层', '家居', '多层', '桌面', '厨房', '衣柜'],
  xiaohongshu: ['桌面', '化妆品', '颜值', '极简', 'ins', '高级感', '宿舍', '卧室'],
}

const PLATFORM_LABELS: Record<string, string> = {
  '1688': '1688',
  taobao: '淘宝',
  xiaohongshu: '小红书',
}

const PLATFORM_BONUS: Record<string, Record<string, number>> = {
  douyin: {1688: 3, taobao: 1, xiaohongshu: 4},
  pinduoduo: {1688: 6, taobao: 2},
  taobao: {1688: 2, taobao: 6},
  xiaohongshu: {1688: 1, taobao: 2, xiaohongshu: 6},
}

const USER_HIDDEN_TEXTS = new Set(['', '-', '--', '待确认', '暂无', '暂无关键词', '暂无趋势数据'])
const TREND_FOCUS_LIMIT = 5
// #endregion

// #region 内部类型
interface ChannelRow {
  _score: number
  channel: string
  channel_label: string
  gmv: number
  gmv_1: null | number
  gmv_7: null | number
  gmv_dod_pct: null | number
  gmv_wow_pct: null | number
  qty_1: null | number
  qty_7: null | number
}

interface EnrichedChannelRow extends ChannelRow {
  health_label: string
  health_score: number
  share: number
}

interface ChannelSummary {
  concentration_pct: number
  dominant: EnrichedChannelRow | null
  fastest: EnrichedChannelRow | null
  risky: EnrichedChannelRow[]
  rows: EnrichedChannelRow[]
  structure: string
  top_active: EnrichedChannelRow | null
  total_gmv: number
  total_qty_1: number
  total_qty_7: number
}

interface Opportunity {
  category: string
  competition: string
  matched_platform?: string
  matched_platform_label?: string
  matched_topic?: string
  price_band: string
  queries: string[]
  raw: Record<string, unknown>
  source?: string
  trend: string
}

interface ProductOverview {
  active_products: string[]
  main_products: string[]
  seed_queries: string[]
  yesterday_active_products: string[]
}

interface Recommendation {
  channel: string
  channel_label: string
  price: string
  priority: string
  query: string
  reason: string
}

interface OpportunityCandidate {
  kind: string
  platform: string
  platform_label: string
  rank: number
  raw: Record<string, unknown>
  search_words: string[]
  signal: string
  text: string
  topic: string
}

interface GrowthRow {
  detail: string
  growth_pct: string
  query: string
}

interface ProductRow {
  category: string
  price: string
  sales: unknown
  title: string
  url: string
}

interface DeepOpportunity {
  growth_rows: GrowthRow[]
  platform: string
  platform_label: string
  primary_query: string
  products: ProductRow[]
  queries: string[]
  rank: unknown
  search_channel: string
  search_channel_label: string
  signal: string
  topic: string
}

interface TrendInfo {
  avg_price: null | number
  blue_ocean_terms: string[]
  growth_terms: string[]
  median_price: null | number
  recent_motion: string
  scale_label: string
  supply_ratio: null | number
  yoy: null | number
}

interface ReportSummary {
  rows: Array<{channel: string; channel_label: string}>
}
// #endregion

// #region 通用格式化与取值
function safeFloat(value: unknown): null | number {
  if (value === null || value === undefined || value === '' || value === '-' || value === '--') {
    return null
  }

  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null

  const cleaned = value
    .trim()
    .replaceAll(',', '')
    .replaceAll('元', '')
    .replaceAll('%', '')
    .replaceAll('＋', '+')
    .replaceAll('－', '-')
  const matched = /[-+]?\d+(?:\.\d+)?/.exec(cleaned)
  if (!matched) return null

  const parsed = Number(matched[0])
  return Number.isNaN(parsed) ? null : parsed
}

function normalizePercent(value: unknown): null | number {
  if (value === null || value === undefined) return null
  const raw = typeof value === 'string' ? value.trim() : value
  const number = safeFloat(raw)
  if (number === null) return null

  // 字符串自带 %, 说明已经是百分数; 否则 [-1,1] 视作小数比例
  if (typeof raw === 'string' && raw.includes('%')) return number
  return number >= -1 && number <= 1 ? number * 100 : number
}

function normalizeChannel(value: unknown): string {
  if (value === null || value === undefined) return ''
  const key = String(value).trim().toLowerCase()
  const rawKey = String(value).trim()
  return CHANNEL_ALIASES[key] ?? CHANNEL_ALIASES[rawKey] ?? key
}

function channelLabel(channel: string): string {
  if (!channel) return '未知渠道'
  return CHANNEL_LABELS[channel] ?? CHANNEL_LABELS[CHANNEL_ALIASES[channel] ?? ''] ?? channel
}

function stringifyValue(value: unknown, fallback = '暂无'): string {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) {
    const parts = value.map((item) => String(item).trim()).filter(Boolean)
    if (parts.length > 0) return parts.join('、')
  }

  return fallback
}

function isUserVisible(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return !USER_HIDDEN_TEXTS.has(value.trim())
  if (Array.isArray(value)) return value.some((item) => isUserVisible(item))
  return true
}

function visibleString(value: unknown): string {
  if (typeof value === 'string') {
    const text = value.trim()
    return isUserVisible(text) ? text : ''
  }

  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter((item) => isUserVisible(item))
      .join('、')
  }

  return isUserVisible(value) ? String(value).trim() : ''
}

function dedupeList(values: Array<unknown>): string[] {
  const result: string[] = []
  for (const value of values) {
    if (typeof value === 'string' && value.trim() && !result.includes(value.trim())) {
      result.push(value.trim())
    }
  }

  return result
}

function dedupePreserveOrder(items: string[]): string[] {
  const deduped: string[] = []
  for (const item of items) {
    const value = item.trim()
    if (value && !deduped.includes(value)) deduped.push(value)
  }

  return deduped
}

function cleanMarkdownText(text: string): string {
  return text
    .replaceAll('**', '')
    .replaceAll('### ', '')
    .replaceAll('#### ', '')
    .replaceAll('→', '')
    .replaceAll('📊', '')
    .replaceAll('🔺', '')
    .replaceAll('🔻', '')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeMdCell(value: unknown): string {
  return String(value ?? '').replaceAll('|', String.raw`\|`)
}

function formatPriceValue(value: number): string {
  const normalized = Math.round(value * 100) / 100
  if (Math.abs(normalized - Math.trunc(normalized)) < 0.01) return String(Math.trunc(normalized))
  return normalized.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
// #endregion

// #region 文本相似度与匹配
function normalizeMatchText(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
}

// 最长公共子序列长度, 用于近似 difflib.SequenceMatcher.ratio
function lcsLength(left: string, right: string): number {
  const leftChars = [...left]
  const rightChars = [...right]
  const previous = Array.from({length: rightChars.length + 1}, () => 0)

  for (const leftChar of leftChars) {
    let diagonal = 0
    for (const [index, rightChar] of rightChars.entries()) {
      const saved = previous[index + 1]
      previous[index + 1] = leftChar === rightChar ? diagonal + 1 : Math.max(previous[index + 1], previous[index])
      diagonal = saved
    }
  }

  return previous[rightChars.length]
}

function sequenceRatio(left: string, right: string): number {
  const total = left.length + right.length
  if (total === 0) return 1
  return (2 * lcsLength(left, right)) / total
}

function seedMatchScore(text: string, seeds: string[]): number {
  const normalizedText = normalizeMatchText(text)
  if (!normalizedText) return 0

  let best = 0
  for (const seed of seeds) {
    const normalizedSeed = normalizeMatchText(seed)
    if (!normalizedSeed) continue
    if (normalizedText === normalizedSeed) return 120
    if (normalizedText.includes(normalizedSeed) || normalizedSeed.includes(normalizedText)) {
      best = Math.max(best, 88 + Math.min(normalizedSeed.length, 6))
      continue
    }

    const overlap = new Set([...normalizedSeed].filter((char) => normalizedText.includes(char))).size
    best = Math.max(best, sequenceRatio(normalizedSeed, normalizedText) * 42 + Math.min(overlap, 5) * 7)
  }

  return best
}

function splitSeedTerms(values: string[]): string[] {
  const seeds: string[] = []
  for (const value of values) {
    if (typeof value !== 'string') continue
    for (const part of value.split(/[、,，;；/]+/)) {
      const text = part.trim()
      if (text.length >= 2 && !seeds.includes(text)) seeds.push(text)
    }
  }

  return seeds
}
// #endregion

// #region 渠道记录解析
function normalizeChannelRecord(
  data: Record<string, unknown>,
  hintedChannel = '',
): ChannelRow | null {
  const channelRaw = pickNonEmpty(data, CHANNEL_KEYS) ?? hintedChannel
  const channel = normalizeChannel(channelRaw)
  const gmvDay = safeFloat(pickNonEmpty(data, GMV_DAY_KEYS))
  const gmv7d = safeFloat(pickNonEmpty(data, GMV_7D_KEYS))
  let gmv = safeFloat(pickNonEmpty(data, GMV_KEYS))
  if (gmv === null) gmv = gmvDay ?? gmv7d

  const dod = normalizePercent(pickNonEmpty(data, DOD_KEYS))
  const wow = normalizePercent(pickNonEmpty(data, WOW_KEYS))
  const qtyDay = safeFloat(pickNonEmpty(data, QTY_DAY_KEYS))
  const qty7d = safeFloat(pickNonEmpty(data, QTY_7D_KEYS))

  if (!channel || gmv === null) return null

  const scoreParts = [gmv, gmvDay, gmv7d, qtyDay, qty7d, dod, wow]
  return {
    _score: scoreParts.filter((part) => part !== null).length,
    channel,
    channel_label: channelLabel(channel),
    gmv,
    gmv_1: gmvDay,
    gmv_7: gmv7d,
    gmv_dod_pct: dod,
    gmv_wow_pct: wow,
    qty_1: qtyDay,
    qty_7: qty7d,
  }
}

function collectChannelRecords(
  node: unknown,
  hintedChannel = '',
  bucket: ChannelRow[] = [],
): ChannelRow[] {
  if (isRecord(node)) {
    const record = normalizeChannelRecord(node, hintedChannel)
    if (record) bucket.push(record)

    for (const [key, value] of Object.entries(node)) {
      let nextHint = normalizeChannel(key)
      if (!(nextHint in CHANNEL_LABELS)) nextHint = ''
      collectChannelRecords(value, nextHint, bucket)
    }
  } else if (Array.isArray(node)) {
    for (const item of node) collectChannelRecords(item, hintedChannel, bucket)
  }

  return bucket
}

function dedupeChannels(records: ChannelRow[]): ChannelRow[] {
  const best = new Map<string, ChannelRow>()
  for (const record of records) {
    const existing = best.get(record.channel)
    if (!existing || record._score > existing._score) best.set(record.channel, record)
  }

  return [...best.values()].sort((left, right) => right.gmv - left.gmv)
}
// #endregion

// #region 商机原始数据解析
function normalizeQueries(value: unknown): string[] {
  let items: string[] = []

  if (typeof value === 'string') {
    items = value
      .split(/[、,，;；\n]+/)
      .map((part) => part.trim())
      .filter(Boolean)
  } else if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) {
        items.push(item.trim())
      } else if (isRecord(item)) {
        const query = pickNonEmpty(item, ['query', 'keyword', 'topic', 'name'])
        if (typeof query === 'string' && query.trim()) items.push(query.trim())
      }
    }
  }

  return dedupePreserveOrder(items)
}

function normalizeTrend(value: unknown): string {
  if (typeof value === 'string' && value.trim()) return value.trim()
  const percent = normalizePercent(value)
  if (percent !== null) {
    const arrow = percent > 0 ? '↑' : percent < 0 ? '↓' : '→'
    return `${arrow} ${Math.abs(percent).toFixed(1)}%`
  }

  return '暂无趋势数据'
}

function normalizeProductItems(value: unknown): string[] {
  const items: string[] = []

  if (typeof value === 'string' && value.trim()) {
    items.push(value.trim())
  } else if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) {
        items.push(item.trim())
        continue
      }

      if (isRecord(item)) {
        const name = pickNonEmpty(item, ['title', 'name', 'product_name', 'offer_name', 'keyword', 'query'])
        if (typeof name === 'string' && name.trim()) items.push(name.trim())
      }
    }
  }

  return dedupeList(items)
}

function extractProductOverview(bizData: Record<string, unknown>): ProductOverview {
  const activeProducts = normalizeProductItems(
    bizData['昨日动销商品'] ?? bizData['昨日动销'] ?? bizData['动销商品'],
  )
  const mainProducts = normalizeProductItems(
    bizData['主营商品'] ?? bizData['主营商品列表'] ?? bizData['主推商品'],
  )

  return {
    active_products: activeProducts,
    main_products: mainProducts,
    seed_queries: dedupeList([...activeProducts, ...mainProducts]),
    yesterday_active_products: activeProducts,
  }
}

function opportunityFromProductOverview(productOverview: ProductOverview): Opportunity | null {
  if (productOverview.seed_queries.length === 0) return null

  const leadProduct = productOverview.seed_queries[0]
  return {
    category: leadProduct || '主营商品盘',
    competition: '待确认',
    price_band: '待确认',
    queries: productOverview.seed_queries.slice(0, 4),
    raw: {
      active_products: productOverview.active_products,
      main_products: productOverview.main_products,
      source: 'shop_daily_product_lists',
    },
    trend: '基于动销商品与主营商品生成',
  }
}

function candidateScore(data: Record<string, unknown>): number {
  let score = 0
  if (pickNonEmpty(data, CATEGORY_KEYS)) score += 3
  if (normalizeQueries(pickNonEmpty(data, QUERY_KEYS)).length > 0) score += 3
  if (pickNonEmpty(data, TREND_KEYS)) score += 1
  if (pickNonEmpty(data, COMPETITION_KEYS)) score += 1
  if (pickNonEmpty(data, PRICE_KEYS)) score += 1
  return score
}

function collectOpportunityCandidates(
  node: unknown,
  bucket: Record<string, unknown>[] = [],
): Record<string, unknown>[] {
  if (isRecord(node)) {
    if (candidateScore(node) >= 4) bucket.push(node)
    for (const value of Object.values(node)) collectOpportunityCandidates(value, bucket)
  } else if (Array.isArray(node)) {
    for (const item of node) collectOpportunityCandidates(item, bucket)
  }

  return bucket
}

function extractOpportunity(bizData: Record<string, unknown>): Opportunity {
  const candidates = collectOpportunityCandidates(bizData)
  let selected: Record<string, unknown> | null = null
  let selectedScore = -1
  for (const candidate of candidates) {
    const score = candidateScore(candidate)
    if (score > selectedScore) {
      selected = candidate
      selectedScore = score
    }
  }

  if (!selected) {
    const textExtracted = extractOpportunityFromTextOutputs(bizData)
    if (textExtracted) return textExtracted

    const productDerived = opportunityFromProductOverview(extractProductOverview(bizData))
    if (productDerived) return productDerived

    return {
      category: '待确认',
      competition: '待确认',
      price_band: '待确认',
      queries: [],
      raw: {},
      trend: '暂无趋势数据',
    }
  }

  return {
    category: stringifyValue(pickNonEmpty(selected, CATEGORY_KEYS), '待确认'),
    competition: stringifyValue(pickNonEmpty(selected, COMPETITION_KEYS), '待确认'),
    price_band: stringifyValue(pickNonEmpty(selected, PRICE_KEYS), '待确认'),
    queries: normalizeQueries(pickNonEmpty(selected, QUERY_KEYS)),
    raw: selected,
    trend: normalizeTrend(pickNonEmpty(selected, TREND_KEYS)),
  }
}

function extractTextSections(text: string): string[] {
  const sectionPattern = /####\s*([^\n]+?)\s*\n((?:(?!\n####|\n###|$).|\n)*)/gm
  const sections: string[] = []
  for (const match of text.matchAll(sectionPattern)) sections.push(match[0].trim())
  return sections
}

function extractQueryCandidatesFromText(text: string): string[] {
  const numberedBold = [...text.matchAll(/\d+\.\s+\*\*([^*]+)\*\*/g)].map((match) => match[1])
  if (numberedBold.length > 0) return dedupePreserveOrder(numberedBold)

  const plain = [...text.matchAll(/\d+\.\s+([^\n]+)/g)].map((match) => match[1])
  return dedupePreserveOrder(plain)
}

function extractPriceBandFromText(text: string): string {
  const tableRows = [
    ...text.matchAll(/\|\s*¥?([^|]+?)\s*\|\s*(\d+)\s*\|\s*([\d.]+%)\s*\|/g),
  ]

  const parsedRows: Array<{count: number; priceRange: string}> = []
  for (const row of tableRows) {
    const priceRange = row[1].trim()
    if (!/\d/.test(priceRange)) continue
    parsedRows.push({count: Number(row[2]), priceRange})
  }

  if (parsedRows.length > 0) {
    let dominant = parsedRows[0]
    for (const row of parsedRows) {
      if (row.count > dominant.count) dominant = row
    }

    const normalizedRange = dominant.priceRange.replaceAll('¥', '').trim()
    const matched = /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/.exec(normalizedRange)
    if (matched) return `¥${matched[1]}-¥${matched[2]}`
    return dominant.priceRange.replaceAll(' ¥', '¥').replaceAll(' - ', '-')
  }

  return '待确认'
}

function extractTrendFromText(text: string): string {
  const parts: string[] = []

  const yoyMatch = /\*\*年同比增长\*\*：([^\n]+)/.exec(text)
  if (yoyMatch) parts.push(cleanMarkdownText(`年同比增长：${yoyMatch[1]}`))

  const recentSection = /####\s*6\.\s*近期动向（最近3个月）\s*\n((?:(?!\n###|$).|\n)*)/m.exec(text)
  if (recentSection) {
    const recentLines = recentSection[1]
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => line.replace(/^[-\s]+/, '').replace(/[-\s]+$/, ''))
    const cleanedLines = recentLines.slice(0, 2).map((line) => cleanMarkdownText(line))
    parts.push(...cleanedLines.filter(Boolean))
  }

  const peakMatch = /-\s*(\d{6}):\s*[\d,.]+\s*←.*?峰值/.exec(text)
  const troughMatch = /-\s*(\d{6}):\s*[\d,.]+\s*←.*?谷底/.exec(text)
  if (peakMatch && troughMatch) parts.push(`峰值在 ${peakMatch[1]}，谷底在 ${troughMatch[1]}`)

  if (parts.length === 0) return '暂无趋势数据'
  return dedupePreserveOrder(parts).join('；').slice(0, 200)
}

function extractCompetitionFromText(text: string): string {
  const hints: string[] = []

  const supplyMatch = /\*\*供需关系\*\*：([^\n]+)/.exec(text)
  if (supplyMatch) {
    const supplyText = cleanMarkdownText(supplyMatch[1])
    if (supplyText) hints.push(supplyText)
  }

  if (text.includes('竞争格局开放')) hints.push('竞争格局开放')
  if (text.includes('流量分布相对分散')) hints.push('流量分布相对分散')
  if (hints.length === 0) return '待确认'

  return dedupePreserveOrder(hints).join('；').slice(0, 160)
}

function extractCategoryFromText(text: string): string {
  for (const pattern of [/\*\*原始查询\*\*：([^\n]+)/, /\*\*查询关键词\*\*：([^\n]+)/]) {
    const matched = pattern.exec(text)
    if (matched) {
      const value = cleanMarkdownText(matched[1])
      if (value) return value
    }
  }

  return '待确认'
}

function extractOpportunityFromTextBlock(text: unknown): Opportunity | null {
  if (typeof text !== 'string' || !text.trim()) return null

  const queries = extractQueryCandidatesFromText(text)
  const category = extractCategoryFromText(text)
  const trend = extractTrendFromText(text)
  const competition = extractCompetitionFromText(text)
  const priceBand = extractPriceBandFromText(text)

  if (
    queries.length === 0 &&
    category === '待确认' &&
    trend === '暂无趋势数据' &&
    competition === '待确认'
  ) {
    return null
  }

  return {
    category,
    competition,
    price_band: priceBand,
    queries,
    raw: {
      output: text,
      sections: extractTextSections(text),
      source: 'text_output',
    },
    trend,
  }
}

function extractOpportunityFromTextOutputs(bizData: Record<string, unknown>): Opportunity | null {
  const candidateTexts: string[] = []
  const lowSalesData = bizData['低销量类目商机数据']
  if (Array.isArray(lowSalesData)) {
    for (const item of lowSalesData) {
      if (isRecord(item) && typeof item.output === 'string') candidateTexts.push(item.output)
    }
  }

  for (const text of candidateTexts) {
    const extracted = extractOpportunityFromTextBlock(text)
    if (extracted) return extracted
  }

  return null
}
// #endregion

// #region 渠道汇总与经营判断
function healthScore(row: EnrichedChannelRow): number {
  const sharePercent = row.share * 100
  const dod = row.gmv_dod_pct ?? 0
  const wow = row.gmv_wow_pct ?? 0

  let score = 45 + Math.min(sharePercent, 60) * 0.45
  score += Math.max(Math.min(dod, 40), -40) * 0.35
  score += Math.max(Math.min(wow, 40), -40) * 0.25
  return Math.max(0, Math.min(Math.round(score), 100))
}

function healthLabel(score: number): string {
  if (score >= 80) return '强势'
  if (score >= 65) return '稳健'
  if (score >= 50) return '观察'
  return '预警'
}

function buildChannelSummary(rows: ChannelRow[]): ChannelSummary {
  const totalGmv = rows.reduce((sum, item) => sum + item.gmv, 0)
  const totalQty1 = rows.reduce((sum, item) => sum + (item.qty_1 ?? 0), 0)
  const totalQty7 = rows.reduce((sum, item) => sum + (item.qty_7 ?? 0), 0)

  const enriched: EnrichedChannelRow[] = rows.map((row) => {
    const enrichedRow: EnrichedChannelRow = {
      ...row,
      health_label: '',
      health_score: 0,
      share: totalGmv ? row.gmv / totalGmv : 0,
    }
    enrichedRow.health_score = healthScore(enrichedRow)
    enrichedRow.health_label = healthLabel(enrichedRow.health_score)
    return enrichedRow
  })

  let dominant: EnrichedChannelRow | null = null
  for (const row of enriched) {
    if (!dominant || row.gmv > dominant.gmv) dominant = row
  }

  const hasGrowthMetrics = enriched.some(
    (row) => row.gmv_dod_pct !== null || row.gmv_wow_pct !== null,
  )
  let fastest: EnrichedChannelRow | null = null
  if (hasGrowthMetrics) {
    let fastestValue = Number.NEGATIVE_INFINITY
    for (const row of enriched) {
      const value = row.gmv_dod_pct ?? Number.NEGATIVE_INFINITY
      if (!fastest || value > fastestValue) {
        fastest = row
        fastestValue = value
      }
    }
  }

  const risky = enriched
    .filter((row) => (row.gmv_dod_pct ?? 0) < 0 || (row.gmv_wow_pct ?? 0) < 0)
    .sort(
      (left, right) =>
        ((left.gmv_dod_pct ?? 0) + (left.gmv_wow_pct ?? 0)) -
        ((right.gmv_dod_pct ?? 0) + (right.gmv_wow_pct ?? 0)),
    )

  const hasQty1 = enriched.some((row) => row.qty_1 !== null)
  let topActive: EnrichedChannelRow | null = null
  if (hasQty1) {
    let topValue = Number.NEGATIVE_INFINITY
    for (const row of enriched) {
      const value = row.qty_1 ?? Number.NEGATIVE_INFINITY
      if (!topActive || value > topValue) {
        topActive = row
        topValue = value
      }
    }
  }

  const concentration = dominant ? dominant.share * 100 : 0
  const structure =
    concentration >= 60
      ? '高度依赖单一渠道'
      : concentration >= 40
        ? '头部渠道集中度偏高'
        : '渠道结构相对均衡'

  return {
    concentration_pct: concentration,
    dominant,
    fastest,
    risky,
    rows: enriched,
    structure,
    top_active: topActive,
    total_gmv: totalGmv,
    total_qty_1: totalQty1,
    total_qty_7: totalQty7,
  }
}

function buildGrowthQuality(summary: ChannelSummary): string {
  const rows = summary.rows
  if (!rows.some((row) => row.gmv_dod_pct !== null || row.gmv_wow_pct !== null)) {
    return '建议先结合动销商品与主营商品判断选品方向，再用 Query 级点击和转化表现验证承接能力。'
  }

  const divergent = rows.filter(
    (row) =>
      row.gmv_dod_pct !== null &&
      row.gmv_wow_pct !== null &&
      row.gmv_dod_pct * row.gmv_wow_pct < 0,
  )
  const strong = rows.filter((row) => (row.gmv_dod_pct ?? 0) > 0 && (row.gmv_wow_pct ?? 0) > 0)

  if (divergent.length > 0) {
    return `${divergent.map((row) => row.channel_label).join('、')} 的增长信号出现分化，建议优先复盘流量来源、商品匹配度和转化链路。`
  }

  if (strong.length > 0) {
    return `${strong.slice(0, 2).map((row) => row.channel_label).join('、')} 的增长信号更稳定，可优先承接新增选品测试。`
  }

  return '当前增长更像结构迁移而非全面走强，建议优先排查流量波动和承接效率。'
}

function buildRiskWarning(summary: ChannelSummary): string {
  const rows = summary.rows
  if (!rows.some((row) => row.gmv_dod_pct !== null || row.gmv_wow_pct !== null)) {
    return '建议优先观察动销商品清单与核心 Query 的承接表现，及时替换弱转化商品。'
  }

  if (summary.risky.length === 0) {
    return '主要渠道暂未出现明显下滑风险，可将精力放在优化高潜力类目测试效率。'
  }

  const top = summary.risky[0]
  return `${top.channel_label} 需重点警惕，建议收缩低转化商品并重新匹配更适合该渠道的切入词。`
}

function extractPriceText(priceBand: string): string {
  const matched = /(\d+(?:\.\d+)?)\s*[-~至]\s*(\d+(?:\.\d+)?)/.exec(priceBand)
  if (matched) return `${matched[1]}-${matched[2]}元`
  return priceBand === '待确认' ? '待确认' : priceBand
}

function defaultQueries(category: string): string[] {
  if (!category || category === '待确认') {
    return ['潜力新品', '高转化长尾词', '场景化爆款词']
  }

  return [`${category} 平价爆款`, `${category} 桌面收纳`, `${category} 家用大容量`]
}

interface QueryScoringRow {
  channel: string
  channel_label: string
  gmv_dod_pct: null | number
  share: number
}

function queryScoreForChannel(query: string, channel: string, row: QueryScoringRow): number {
  const hints = QUERY_HINTS[channel] ?? []
  const hintScore = hints.filter((hint) => query.includes(hint)).length
  return hintScore + row.share * 100 * 0.1 + Math.max(row.gmv_dod_pct ?? 0, 0) * 0.05
}

function buildQueryRecommendations(
  summary: ChannelSummary,
  opportunity: Opportunity,
): Recommendation[] {
  let rows: QueryScoringRow[] = summary.rows
  const queries =
    opportunity.queries.length > 0 ? opportunity.queries : defaultQueries(opportunity.category)
  const priceText = extractPriceText(opportunity.price_band)
  const productListMode = opportunity.raw?.source === 'shop_daily_product_lists'
  const liveMarketMode = opportunity.source === 'opportunities_live_match'

  if (rows.length === 0) {
    rows = ['taobao', 'douyin', 'xiaohongshu', 'pinduoduo'].map((channel) => ({
      channel,
      channel_label: channelLabel(channel),
      gmv_dod_pct: 0,
      share: 0,
    }))
  }

  const recommendations: Recommendation[] = []
  const maxQueries = liveMarketMode ? 1 : 4
  for (const [index, query] of queries.slice(0, maxQueries).entries()) {
    let bestRow = rows[0]
    for (const row of rows) {
      if (queryScoreForChannel(query, row.channel, row) > queryScoreForChannel(query, bestRow.channel, bestRow)) {
        bestRow = row
      }
    }

    const priority = index === 0 ? 'P0' : index < 3 ? 'P1' : 'P2'
    let reason: string
    if (productListMode) {
      reason =
        `${bestRow.channel_label} 当前承接能力较强，且“${query}”与该渠道的` +
        `${CHANNEL_PROFILES[bestRow.channel] ?? '用户需求'}更匹配；结合动销商品与主营商品信号，适合优先测试。`
    } else if (liveMarketMode) {
      const topicText = opportunity.matched_topic || query
      const signalText = visibleString(opportunity.trend)
      const signalSuffix = signalText ? `，当前商机信号 ${signalText}` : ''
      reason =
        `“${topicText}”与${bestRow.channel_label}当前承接人群更匹配，` +
        `先用“${query}”做单词测款更稳妥${signalSuffix}。`
    } else {
      const marketContext: string[] = []
      if (isUserVisible(opportunity.trend)) marketContext.push(opportunity.trend)
      if (isUserVisible(opportunity.competition)) marketContext.push(`${opportunity.competition}竞争环境`)
      const marketText = marketContext.length > 0 ? marketContext.join('与') : '实时商机信号'
      reason =
        `${bestRow.channel_label} 当前承接能力较强，且“${query}”与该渠道的` +
        `${CHANNEL_PROFILES[bestRow.channel] ?? '用户需求'}更匹配；结合${marketText}，适合优先测试。`
    }

    recommendations.push({
      channel: bestRow.channel,
      channel_label: bestRow.channel_label,
      price: priceText,
      priority,
      query,
      reason,
    })
  }

  return recommendations
}

function buildExecSummary(
  summary: ChannelSummary,
  opportunity: Opportunity,
  recommendations: Recommendation[],
): string {
  const firstQuery = recommendations[0]?.query ?? '核心长尾词'
  const focusTopic =
    visibleString(opportunity.matched_topic) || visibleString(opportunity.category) || '主营商品'
  return (
    `建议围绕“${focusTopic}”相关商品做小步快跑验证，优先测试“${firstQuery}”等 Query，` +
    '再按点击、转化和加购表现放大高匹配渠道。'
  ).slice(0, 200)
}
// #endregion

// #region 商机候选与深度洞察
function preferredChannelsFromSummary(summary: ReportSummary): string[] {
  return dedupeList(summary.rows.map((row) => row.channel).filter(Boolean))
}

function extractCandidateGrowthRows(candidate: OpportunityCandidate): GrowthRow[] {
  const rows: GrowthRow[] = []
  const contentList = candidate.raw?.content
  if (!Array.isArray(contentList)) return rows

  for (const item of contentList) {
    if (!isRecord(item)) continue
    const query = stringifyValue(item.searchWord ?? item.title, '')
    const detail = cleanMarkdownText(stringifyValue(item.text, ''))
    if (!query && !detail) continue

    const growthMatch = /(\d+(?:\.\d+)?)\s*%/.exec(detail)
    rows.push({
      detail,
      growth_pct: growthMatch ? `${growthMatch[1]}%` : '-',
      query: query || '待确认词',
    })
  }

  return rows
}

function rankedMarketCandidates(opportunity: Opportunity): OpportunityCandidate[] {
  const raw = isRecord(opportunity.raw) ? opportunity.raw : {}
  const ranked = Array.isArray(raw.ranked_candidates) ? raw.ranked_candidates : []
  const candidates: OpportunityCandidate[] = []
  const seen = new Set<string>()

  const appendCandidate = (candidate: Record<string, unknown>): void => {
    const topic = stringifyValue(candidate.topic, '')
    const searchWords = dedupeList(Array.isArray(candidate.search_words) ? candidate.search_words : [])
    const key = `${topic}|${String(candidate.platform ?? '')}|${searchWords.join(',')}`
    if (seen.has(key)) return
    seen.add(key)
    candidates.push(candidate as unknown as OpportunityCandidate)
  }

  for (const item of ranked) {
    if (isRecord(item)) appendCandidate(item)
  }

  if (isRecord(raw.matched_opportunity)) appendCandidate(raw.matched_opportunity)

  if (candidates.length === 0) {
    appendCandidate({
      platform: opportunity.matched_platform ?? '',
      platform_label: opportunity.matched_platform_label ?? '',
      query: '',
      rank: '',
      search_words: dedupeList(opportunity.queries),
      signal: opportunity.trend,
      text: '',
      topic: opportunity.matched_topic || opportunity.category || '核心商机',
    })
  }

  return candidates.slice(0, 2)
}

function chooseSearchChannel(
  candidate: OpportunityCandidate,
  recommendations: Recommendation[],
  preferredChannels: string[],
): string {
  const candidateQueries = dedupeList(candidate.search_words ?? [])
  for (const query of candidateQueries) {
    for (const recommendation of recommendations) {
      if (recommendation.query === query && recommendation.channel) return recommendation.channel
    }
  }

  if (preferredChannels.length > 0) return preferredChannels[0]

  const platform = normalizeChannel(candidate.platform)
  return ['douyin', 'pinduoduo', 'taobao', 'xiaohongshu'].includes(platform) ? platform : ''
}

function extractTrendSectionTerms(text: string, sectionTitle: string, limit = 2): string[] {
  const pattern = new RegExp(
    `####\\s*${sectionTitle}（\\d+\\s*条）\\n((?:(?!\\n#### |\\n### |$).|\\n)*)`,
    'm',
  )
  const matched = pattern.exec(text)
  if (!matched) return []

  const terms = [...matched[1].matchAll(/\d+\.\s+\*\*([^*]+)\*\*/g)].map((term) => term[1])
  return dedupeList(terms.map((term) => cleanMarkdownText(term))).slice(0, limit)
}

function extractTrendRecentMotion(text: string): string {
  const pattern = /####\s*\d+\.\s*近期动向（最近3个月）\s*\n\n(?:-[^\n]*\n)?-\s*([^\n]+)/m
  const matched = pattern.exec(text)
  return matched ? cleanMarkdownText(matched[1]) : ''
}

function extractTrendNumber(text: string, pattern: RegExp): null | number {
  const matched = pattern.exec(text)
  return matched ? safeFloat(matched[1]) : null
}

function extractTrendText(text: string, pattern: RegExp): string {
  const matched = pattern.exec(text)
  return matched ? cleanMarkdownText(matched[1]) : ''
}

function normalizeTrendQuery(product: string): string {
  const cleaned = stringifyValue(product, '').replaceAll('其他', '').trim()
  if (!cleaned) return ''

  const candidates: string[] = []
  for (const part of cleaned.split(/[、,，;；/]+/)) {
    const value = part.trim().replace(/(用品|用具|产品|商品)$/, '')
    if (value.length >= 2) candidates.push(value)
  }

  const deduped = dedupeList(candidates)
  return deduped.find((candidate) => candidate.length >= 2 && candidate.length <= 5) ?? deduped[0] ?? ''
}

function pickTrendFocusProducts(
  mainProducts: string[],
  deepOpportunities: DeepOpportunity[],
  limit = TREND_FOCUS_LIMIT,
): string[] {
  const seeds: string[] = []
  for (const item of deepOpportunities) {
    seeds.push(item.topic, item.primary_query, ...item.queries)
  }
  const dedupedSeeds = dedupeList(seeds)

  const ranked = mainProducts.map((product, index) => ({
    index,
    product,
    score: seedMatchScore(product, dedupedSeeds),
  }))
  ranked.sort((left, right) => right.score - left.score || left.index - right.index)

  const selected = ranked.slice(0, limit).map((item) => item.product)
  if (selected.length < limit) {
    for (const product of mainProducts) {
      if (!selected.includes(product)) selected.push(product)
      if (selected.length >= limit) break
    }
  }

  return selected.slice(0, limit)
}

function buildTrendMarketAssessment(trendInfo: TrendInfo): string {
  const parts = [trendInfo.scale_label || '类目']
  if (trendInfo.supply_ratio !== null) {
    parts.push(
      trendInfo.supply_ratio >= 1
        ? `供需比${trendInfo.supply_ratio.toFixed(2)}，承接还可以`
        : `供需比${trendInfo.supply_ratio.toFixed(2)}，供给偏多`,
    )
  }

  if (trendInfo.yoy !== null) parts.push(`年同比${trendInfo.yoy >= 0 ? '+' : ''}${trendInfo.yoy.toFixed(1)}%`)
  if (trendInfo.recent_motion) parts.push(trendInfo.recent_motion)
  return parts.slice(0, 3).join('；')
}

function buildTrendUserSuggestion(trendInfo: TrendInfo, deepOpportunities: DeepOpportunity[]): string {
  const pickTerms =
    trendInfo.blue_ocean_terms.length > 0 ? trendInfo.blue_ocean_terms : trendInfo.growth_terms

  if (pickTerms.length > 0) {
    const queryText = pickTerms.slice(0, 2).join(' / ')
    if (trendInfo.median_price !== null) {
      return `优先试“${queryText}”，定价先贴近¥${Math.round(trendInfo.median_price)}中位带，更容易测出承接。`
    }

    return `优先试“${queryText}”，先做细分词小批量测试，不要一上来铺大路货。`
  }

  if (
    trendInfo.supply_ratio !== null &&
    trendInfo.supply_ratio < 0.8 &&
    trendInfo.yoy !== null &&
    trendInfo.yoy <= -15
  ) {
    return '先保留基础款，不建议重投；除非有明显差异化场景或更强的价格优势。'
  }

  if (trendInfo.supply_ratio !== null && trendInfo.supply_ratio >= 1) {
    const queryHint = deepOpportunities[0]?.primary_query ?? ''
    if (queryHint) {
      return `可以围绕“${queryHint}”延展近似款，优先做同人群、同场景的小范围测试。`
    }

    return '可以继续保留并做细分词测试，先验证点击和转化后再扩大。'
  }

  return '先小批量试词试图，跑出正反馈后再追加预算，不要平均分配资源。'
}

function seededVariant(options: string[], seedText: string, salt = 0): string {
  if (options.length === 0) return ''
  const total = [...seedText].reduce((sum, char, index) => sum + (index + 1 + salt) * (char.codePointAt(0) ?? 0), 0)
  return options[total % options.length]
}

function buildNoActiveProductsMessage(
  mainProducts: string[],
  deepOpportunities: DeepOpportunity[],
): string {
  const focusTopic = deepOpportunities.length > 0 ? visibleString(deepOpportunities[0].topic) : ''
  const focusQuery = deepOpportunities.length > 0 ? visibleString(deepOpportunities[0].primary_query) : ''
  const focusProduct = mainProducts.length > 0 ? visibleString(mainProducts[0]) : ''
  const seedParts = dedupeList([focusProduct, focusTopic, focusQuery, ...mainProducts.slice(0, 3)])
  const seedText = seedParts.join('|') || 'shop_daily_no_active_products'

  const openings = [
    '最近店里的商品还没有跑出动销',
    '这段时间你的商品暂时还没迎来动销',
    '近期商品这边还没有看到动销起色',
    '最近这批商品暂时还没跑出成交节奏',
    '这一阵店铺商品还没有开始动销',
  ]
  const reassurances = ['先别急', '先不用焦虑', '也别灰心', '别先急着下判断', '这个阶段先稳住节奏就好']
  const bridges = [
    '我已经顺着你现在的商品盘筛了几条更容易先出单的商机',
    '已经结合你当前主营方向挑了几条更值得先测的商机',
    '先帮你把更有机会起量的商机方向拎出来了',
    '下面给你留的是更容易承接流量的商机方向',
    '我先替你筛了一轮更有机会跑出首单的商机',
  ]
  const focusClauses = [
    focusTopic ? `，可以优先围绕“${focusTopic}”去试` : '',
    focusQuery ? `，先从“${focusQuery}”这类词切进去更顺手` : '',
    focusProduct ? `，先把“${focusProduct}”相关款打磨扎实会更容易接住流量` : '',
    '',
  ]

  const opening = seededVariant(openings, seedText, 3)
  const reassurance = seededVariant(reassurances, seedText, 11)
  const bridge = seededVariant(bridges, seedText, 19)
  const focusClause = seededVariant(focusClauses, seedText, 29)
  return `${opening}，${reassurance}，${bridge}${focusClause}。`
}

function buildActiveProductsSection(
  activeProducts: string[],
  mainProducts: string[],
  deepOpportunities: DeepOpportunity[],
): string[] {
  if (activeProducts.length === 0) {
    return [
      '## 第一部分：店铺经营状态',
      '',
      '### 动销情况',
      buildNoActiveProductsMessage(mainProducts, deepOpportunities),
    ]
  }

  const lines = ['## 第一部分：店铺经营状态', '', '### 动销情况', '| 序号 | 动销商品 |', '| --- | --- |']
  for (const [index, product] of activeProducts.entries()) {
    lines.push(`| ${index + 1} | ${escapeMdCell(product)} |`)
  }

  return lines
}

function buildOpportunityDetailSection(item: DeepOpportunity, index: number): string[] {
  const lines = [`### 商机 ${index}：${item.topic}`, '| 指标 | 数值 |', '| --- | --- |']
  lines.push(`| 来源平台 | ${item.platform_label || '-'} |`, `| 市场热度 | ${item.signal || '-'} |`, `| 排名 | ${item.rank || '-'} |`, `| 推荐切入词 | ${item.primary_query || '-'} |`, `| 推荐搜品渠道 | ${item.search_channel_label} |`)

  if (item.growth_rows.length > 0) {
    lines.push('', '| 搜索词 | 搜索增速 | 机会说明 |', '| --- | --- | --- |')
    for (const row of item.growth_rows.slice(0, 3)) {
      lines.push(`| ${escapeMdCell(row.query)} | ${row.growth_pct} | ${escapeMdCell(row.detail)} |`)
    }
  }

  if (item.products.length > 0) {
    lines.push('', '| 推荐商品 | 价格 | 30天销量 | 类目 |', '| --- | --- | --- | --- |')
    for (const product of item.products) {
      const title = escapeMdCell(product.title)
      lines.push(`| [${title}](${product.url}) | ¥${product.price} | ${product.sales} | ${escapeMdCell(product.category)} |`)
    }
  }

  return lines
}
// #endregion

// #region 回退链路
function parseVolume(value: unknown): number {
  if (value === null || value === undefined || value === '' || value === '-' || value === '--') return 0
  if (typeof value === 'number') return value

  let text = String(value).trim().replaceAll('+', '')
  if (text.startsWith('<')) text = text.slice(1)
  const multiplier = text.includes('万') ? 10_000 : 1
  text = text.replaceAll('万', '')
  return (safeFloat(text) ?? 0) * multiplier
}

function collectGraphicCounts(section: Record<string, unknown>): Record<string, string> {
  const counts: Record<string, string> = {}
  if (!isRecord(section.graphic) || !Array.isArray(section.graphic.list)) return counts

  for (const item of section.graphic.list) {
    if (isRecord(item) && item.topic) counts[String(item.topic)] = stringifyValue(item.count, '')
  }

  return counts
}

function buildOpportunityCandidate(
  platform: string,
  kind: string,
  item: Record<string, unknown>,
  counts: Record<string, string>,
): OpportunityCandidate {
  const searchWords: string[] = []
  const texts: string[] = []
  const contentList = Array.isArray(item.content) ? item.content : []
  for (const content of contentList) {
    if (!isRecord(content)) continue
    const word = content.searchWord ?? content.title
    if (typeof word === 'string' && word.trim()) searchWords.push(word.trim())
    if (typeof content.text === 'string' && content.text.trim()) texts.push(content.text.trim())
  }

  const topic = stringifyValue(item.topic, '待确认')
  return {
    kind,
    platform,
    platform_label: PLATFORM_LABELS[platform] ?? platform,
    rank: Number(item.rank ?? 999),
    raw: item,
    search_words: dedupeList(searchWords),
    signal: counts[topic] ?? '',
    text: texts.join(' '),
    topic,
  }
}

function flattenOpportunityCandidates(opportunitiesData: Record<string, unknown>): OpportunityCandidate[] {
  const candidates: OpportunityCandidate[] = []
  for (const [platform, platformData] of Object.entries(opportunitiesData)) {
    if (!isRecord(platformData)) continue

    for (const kind of ['trend', 'hot']) {
      const section = platformData[kind]
      if (!isRecord(section)) continue

      const counts = collectGraphicCounts(section)
      const detail = Array.isArray(section.detail) ? section.detail : []
      for (const item of detail) {
        if (isRecord(item)) candidates.push(buildOpportunityCandidate(platform, kind, item, counts))
      }
    }
  }

  return candidates
}

function buildShopDailySeedContext(
  summary: ChannelSummary,
  opportunity: Opportunity,
  productOverview: ProductOverview,
): {preferred_channels: string[]; seeds: string[]} {
  const preferredChannels = dedupeList(
    summary.rows.map((row) => row.channel).filter(Boolean),
  )
  const seeds = splitSeedTerms([
    opportunity.category,
    ...opportunity.queries,
    ...productOverview.main_products,
    ...(productOverview.active_products.length > 0
      ? productOverview.active_products
      : productOverview.yesterday_active_products),
  ])
  return {preferred_channels: preferredChannels, seeds: seeds.slice(0, 16)}
}

function shopDailyOpportunityScore(
  candidate: OpportunityCandidate,
  seedContext: {preferred_channels: string[]; seeds: string[]},
): number {
  const seeds = seedContext.seeds
  if (seeds.length === 0) return 0

  const topicScore = seedMatchScore(candidate.topic, seeds) * 1.2
  const queryScore = Math.max(
    0,
    ...(candidate.search_words ?? []).map((word) => seedMatchScore(word, seeds)),
  )
  const textScore = seedMatchScore(candidate.text, seeds) * 0.25
  let score = Math.max(topicScore, queryScore) + textScore

  for (const channel of seedContext.preferred_channels) {
    score += PLATFORM_BONUS[channel]?.[candidate.platform] ?? 0
  }

  if (candidate.kind === 'trend') score += 2
  score += Math.max(0, 8 - Math.min(candidate.rank || 999, 8))
  return score
}

function pickPreciseQuery(
  candidate: OpportunityCandidate,
  seeds: string[],
  fallbackQueries: string[],
): string {
  const candidateQueries = dedupeList(candidate.search_words ?? [])
  const queries = candidateQueries.length > 0 ? candidateQueries : dedupeList(fallbackQueries)
  if (queries.length === 0) return ''

  let best = queries[0]
  let bestScore = seedMatchScore(best, seeds)
  for (const query of queries.slice(1)) {
    const score = seedMatchScore(query, seeds)
    if (score > bestScore) {
      best = query
      bestScore = score
    }
  }

  return best
}

function opportunityMatchScore(
  candidate: OpportunityCandidate,
  userContext: Record<string, unknown>,
): number {
  const latestSearch = isRecord(userContext.latest_search) ? userContext.latest_search : {}
  const keywords = dedupeList([latestSearch.query, latestSearch.category])
  let score = 0

  for (const keyword of keywords) {
    if (!keyword || keyword === '待确认') continue
    if (candidate.topic.includes(keyword) || keyword.includes(candidate.topic)) score += 30
    if ((candidate.search_words ?? []).some((word) => word.includes(keyword) || keyword.includes(word))) {
      score += 18
    }

    if (candidate.text.includes(keyword)) score += 6
  }

  const preferredChannels = Array.isArray(userContext.preferred_channels) ? userContext.preferred_channels : []
  for (const channel of preferredChannels) {
    if (typeof channel === 'string') score += PLATFORM_BONUS[channel]?.[candidate.platform] ?? 0
  }

  if (candidate.kind === 'trend') score += 3
  score += Math.max(0, 10 - Math.min(candidate.rank || 999, 10))
  return score
}

function estimateCompetition(candidate: OpportunityCandidate): string {
  const rank = candidate.rank || 999
  if (candidate.kind === 'hot' && rank <= 2) return '高'
  if (rank <= 2) return '中高'
  if (rank <= 5) return '中'
  return '中低'
}

function fallbackOpportunityFromContext(
  userContext: Record<string, unknown>,
  opportunitiesData: Record<string, unknown>,
): Opportunity {
  const latestSearch = isRecord(userContext.latest_search) ? userContext.latest_search : {}
  const category = stringifyValue(latestSearch.category, '待确认')
  const fallback: Opportunity = {
    category,
    competition: '待验证',
    matched_platform: '',
    matched_platform_label: '',
    matched_topic: '',
    price_band: stringifyValue(latestSearch.price_band, '待确认'),
    queries: defaultQueries(category),
    raw: {},
    source: 'user_context',
    trend: '基于用户搜索偏好回退生成',
  }

  const candidates = flattenOpportunityCandidates(opportunitiesData)
  if (candidates.length === 0) return fallback

  const scored = candidates.map((candidate) => ({
    candidate,
    score: opportunityMatchScore(candidate, userContext),
  }))
  const rankedCandidates = scored
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 2)
    .map((item) => ({...item.candidate, score: Math.round(item.score * 100) / 100}))

  let best = scored[0]
  for (const item of scored.slice(1)) {
    if (item.score > best.score) best = item
  }

  const queries = dedupeList([...(best.candidate.search_words ?? []), ...defaultQueries(category)]).slice(0, 4)
  return {
    ...fallback,
    competition: estimateCompetition(best.candidate),
    matched_platform: best.candidate.platform,
    matched_platform_label: best.candidate.platform_label,
    matched_topic: best.candidate.topic,
    queries,
    raw: {matched_opportunity: best.candidate, ranked_candidates: rankedCandidates},
    source: 'opportunities_fallback',
    trend:
      best.candidate.signal ||
      (best.candidate.kind === 'trend' ? '近1小时趋势走强' : '近1小时热度靠前'),
  }
}

function chooseChannelForQuery(query: string, preferredChannels: string[]): string {
  const channels = preferredChannels.length > 0 ? preferredChannels : ['pinduoduo']
  let bestChannel = channels[0]
  let bestScore = Number.NEGATIVE_INFINITY
  for (const [index, channel] of channels.entries()) {
    let score = (QUERY_HINTS[channel] ?? []).filter((hint) => query.includes(hint)).length
    score += channels.length - index
    if (score > bestScore) {
      bestChannel = channel
      bestScore = score
    }
  }

  return bestChannel
}

function buildFallbackRecommendations(
  userContext: Record<string, unknown>,
  opportunity: Opportunity,
): Recommendation[] {
  const latestSearch = isRecord(userContext.latest_search) ? userContext.latest_search : {}
  const preferredChannels = Array.isArray(userContext.preferred_channels)
    ? userContext.preferred_channels.filter((channel): channel is string => typeof channel === 'string')
    : []
  const queries = dedupeList([...opportunity.queries, ...defaultQueries(opportunity.category)]).slice(0, 1)
  const sourceHint = opportunity.matched_topic || stringifyValue(latestSearch.query, opportunity.category)

  return queries.map((query, index) => {
    const channel = chooseChannelForQuery(query, preferredChannels)
    return {
      channel,
      channel_label: channelLabel(channel),
      price: opportunity.price_band || '待确认',
      priority: index === 0 ? 'P0' : index < 3 ? 'P1' : 'P2',
      query,
      reason:
        `结合搜索记录“${stringifyValue(latestSearch.query, opportunity.category)}”` +
        `与商机话题“${sourceHint}”，该词更适合在${channelLabel(channel)}先做测款。`,
    }
  })
}

function buildFallbackAnalysisPayload(
  userContext: Record<string, unknown>,
  opportunity: Opportunity,
  recommendations: Recommendation[],
  fallbackReason: string,
): Record<string, unknown> {
  const inputPayload = {
    bound_shops: userContext.bound_shops ?? [],
    latest_search: userContext.latest_search ?? {},
    preferred_channels: userContext.preferred_channels ?? [],
  }
  const opportunityPayload = {
    competition: opportunity.competition,
    main_product: opportunity.category,
    main_products: opportunity.queries,
    market_query: opportunity.queries[0] ?? '',
    market_topic: opportunity.matched_topic ?? '',
    matched_platform: opportunity.matched_platform ?? '',
    matched_topic: opportunity.matched_topic ?? '',
    price_band: opportunity.price_band,
    product_signal: opportunity.trend,
  }
  const derivedMetrics = {
    analysis_mode: 'opportunities_fallback',
    fallback_reason: fallbackReason,
    missing_shop_daily_data: true,
    preferred_channels: userContext.preferred_channels ?? [],
    recommended_queries: recommendations,
  }

  return {
    derived_metrics: derivedMetrics,
    input: inputPayload,
    input_text: JSON.stringify(inputPayload, undefined, 2),
    mode: 'opportunities_fallback',
    oppo: opportunityPayload,
    oppo_text: JSON.stringify(opportunityPayload, undefined, 2),
  }
}
// #endregion

function normalizeDictPayload(value: unknown, capabilityName: string): Record<string, unknown> {
  if (value === null || value === undefined) {
    throw new Shop1688ServiceError(`${capabilityName}接口返回为空`)
  }

  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return {}

    try {
      const parsed = JSON.parse(text) as unknown
      if (!isRecord(parsed)) throw new Shop1688ServiceError(`${capabilityName}返回结构异常`)
      return parsed
    } catch (error) {
      if (error instanceof Shop1688ServiceError) throw error
      throw new Shop1688ServiceError(`${capabilityName}返回结构异常：${(error as Error).message}`)
    }
  }

  if (!isRecord(value)) throw new Shop1688ServiceError(`${capabilityName}返回结构异常`)
  return value
}

/**
 * 店铺经营日报服务(门面 + 组合)。
 *
 * 聚合 search / shops / opportunities / trend 四个能力, 输出可直接展示的 markdown
 * 与结构化数据。
 */
export class ShopDailyService {
  private readonly client: Shop1688HttpClient
  private readonly opportunitiesService: OpportunitiesService
  private readonly searchService: SearchService
  private readonly shopsService: ShopsService
  private readonly store: Shop1688SnapshotStore
  private readonly trendService: TrendService

  constructor(
    client: Shop1688HttpClient,
    store: Shop1688SnapshotStore,
    searchService: SearchService,
    shopsService: ShopsService,
    opportunitiesService: OpportunitiesService,
    trendService: TrendService,
  ) {
    this.client = client
    this.store = store
    this.searchService = searchService
    this.shopsService = shopsService
    this.opportunitiesService = opportunitiesService
    this.trendService = trendService
  }

  async fetchShopDaily(timeoutSeconds = 25): Promise<{data: Record<string, unknown>; markdown: string}> {
    const model = await this.fetchShopDailyModel(timeoutSeconds)
    if (model === null) {
      return this.buildFallbackResult(Math.min(timeoutSeconds, 20), 'api_500_fallback')
    }

    const bizData = normalizeDictPayload(model.bizData, '店铺经营日报')
    if (Object.keys(bizData).length === 0) {
      return this.buildFallbackResult(Math.min(timeoutSeconds, 20), 'empty_bizdata_fallback')
    }

    const channels = dedupeChannels(collectChannelRecords(bizData))
    const summary = buildChannelSummary(channels)
    const productOverview = extractProductOverview(bizData)
    let opportunity = extractOpportunity(bizData)
    opportunity = await this.enrichOpportunityWithLiveMarket(
      summary,
      productOverview,
      opportunity,
      Math.min(timeoutSeconds, 12),
    )
    const recommendations = buildQueryRecommendations(summary, opportunity)
    const analysisPayload = buildAnalysisPayload(summary, opportunity, productOverview)
    const markdown = await this.buildShopDailyReportMarkdown(
      summary,
      opportunity,
      productOverview,
      recommendations,
    )

    return {
      data: {
        analysis_payload: analysisPayload,
        channels: summary.rows,
        opportunity,
        product_overview: productOverview,
        raw: bizData,
        recommendations,
        summary: {
          concentration_pct: summary.concentration_pct,
          dominant_channel: summary.dominant?.channel ?? '',
          exec_summary_hint: buildExecSummary(summary, opportunity, recommendations),
          fastest_channel: summary.fastest?.channel ?? '',
          growth_quality_hint: buildGrowthQuality(summary),
          risk_warning_hint: buildRiskWarning(summary),
          structure: summary.structure,
          total_gmv: summary.total_gmv,
        },
      },
      markdown,
    }
  }

  private async fetchShopDailyModel(
    timeoutSeconds: number,
    retryTimes = 3,
  ): Promise<null | Record<string, unknown>> {
    for (let attempt = 0; attempt < retryTimes; attempt++) {
      try {
        return await this.clientPostShopDaily(timeoutSeconds)
      } catch (error) {
        if (!(error instanceof Shop1688ServiceError) || error.code !== 500) throw error
        if (attempt < retryTimes - 1) {
          await new Promise((resolve) => {
            setTimeout(resolve, Math.min(1 + attempt, 2) * 1000)
          })
          continue
        }

        return null
      }
    }

    return null
  }

  private async clientPostShopDaily(timeoutSeconds: number): Promise<Record<string, unknown>> {
    return this.client.post('/1688claw/skill/workflow', {code: 'shop_daily'}, timeoutSeconds)
  }

  private async buildShopDailyReportMarkdown(
    summary: ReportSummary,
    opportunity: Opportunity,
    productOverview: ProductOverview,
    recommendations: Recommendation[],
  ): Promise<string> {
    const activeProducts =
      productOverview.active_products.length > 0
        ? productOverview.active_products
        : productOverview.yesterday_active_products
    const mainProducts = productOverview.main_products
    const preferredChannels = preferredChannelsFromSummary(summary)
    const deepOpportunities = await this.buildDeepOpportunities(
      opportunity,
      recommendations,
      preferredChannels,
    )

    const lines = buildActiveProductsSection(activeProducts, mainProducts, deepOpportunities)
    lines.push(...(await this.buildMainProductMatrix(mainProducts, deepOpportunities)), '', '## 第二部分：精选商机深度洞察')
    for (const [index, item] of deepOpportunities.entries()) {
      lines.push('', ...buildOpportunityDetailSection(item, index + 1))
    }

    return lines.join('\n')
  }

  private async buildDeepOpportunities(
    opportunity: Opportunity,
    recommendations: Recommendation[],
    preferredChannels: string[],
  ): Promise<DeepOpportunity[]> {
    const deepItems: DeepOpportunity[] = []
    for (const candidate of rankedMarketCandidates(opportunity)) {
      const queryList = dedupeList(
        (candidate.search_words ?? []).length > 0 ? candidate.search_words : opportunity.queries,
      )
      const primaryQuery = queryList[0] ?? ''
      const searchChannel = chooseSearchChannel(candidate, recommendations, preferredChannels)
      const products = await this.searchRecommendedProducts(primaryQuery, searchChannel)
      deepItems.push({
        growth_rows: extractCandidateGrowthRows(candidate),
        platform: candidate.platform || opportunity.matched_platform || '',
        platform_label: candidate.platform_label || opportunity.matched_platform_label || '',
        primary_query: primaryQuery,
        products,
        queries: queryList,
        rank: candidate.rank ?? '',
        search_channel: searchChannel,
        search_channel_label: searchChannel ? channelLabel(searchChannel) : '全渠道',
        signal: stringifyValue(candidate.signal, stringifyValue(opportunity.trend, '')),
        topic: stringifyValue(candidate.topic, stringifyValue(opportunity.matched_topic, '核心商机')),
      })
    }

    return deepItems.slice(0, 2)
  }

  private async searchRecommendedProducts(
    query: string,
    channel: string,
    maxItems = 4,
  ): Promise<ProductRow[]> {
    if (!query) return []

    let products: Awaited<ReturnType<SearchService['searchProducts']>> = []
    const triedChannels = dedupeList([channel, ''])
    for (const currentChannel of triedChannels) {
      try {
        products = await this.searchService.searchProducts(query, currentChannel)
      } catch {
        products = []
      }

      if (products.length > 0) break
    }

    return products.slice(0, maxItems).map((product) => {
      const stats = product.stats ?? {}
      return {
        category: typeof stats.categoryName === 'string' && stats.categoryName ? stats.categoryName : '-',
        price: product.price,
        sales: stats.last30DaysSales ?? '-',
        title: product.title,
        url: product.url,
      }
    })
  }

  private async buildMainProductMatrix(
    mainProducts: string[],
    deepOpportunities: DeepOpportunity[],
  ): Promise<string[]> {
    const focusProducts = pickTrendFocusProducts(mainProducts, deepOpportunities, TREND_FOCUS_LIMIT)
    const lines = ['', '### 主营商品矩阵', '| 品类 | 市场评估 | 用户建议 |', '| --- | --- | --- |']
    for (const product of focusProducts) {
      const trendQuery = normalizeTrendQuery(product)
      const insight = await this.fetchTrendMatrixRow(product, trendQuery, deepOpportunities)
      lines.push(
        `| ${escapeMdCell(product)} | ${escapeMdCell(insight.assessment)} | ${escapeMdCell(insight.suggestion)} |`,
      )
    }

    return lines
  }

  private async fetchTrendMatrixRow(
    product: string,
    query: string,
    deepOpportunities: DeepOpportunity[],
  ): Promise<{assessment: string; product: string; suggestion: string}> {
    if (!query) {
      return {
        assessment: '未拿到趋势数据',
        product,
        suggestion: '当前主营商品没有匹配到可用趋势词，先保留基础供给，后续再补趋势验证。',
      }
    }

    let result: Awaited<ReturnType<TrendService['fetchTrend']>>
    try {
      result = await this.trendService.fetchTrend(query, 10)
    } catch {
      return {
        assessment: '未拿到趋势数据',
        product,
        suggestion: '先保留基础供给，后续再补趋势验证，不建议当前重投。',
      }
    }

    const text = typeof result.data === 'string' ? result.data : stringifyValue(result.data, '')
    const scaleLine = extractTrendText(text, /\*\*市场规模\*\*：([^\n]+)/)
    const scaleLabel = scaleLine.includes('→') ? scaleLine.split('→')[1].trim() : ''

    const trendInfo: TrendInfo = {
      avg_price: extractTrendNumber(text, /\*\*均价\*\*：¥?([-\d.]+)/),
      blue_ocean_terms: extractTrendSectionTerms(text, '蓝海商机'),
      growth_terms: extractTrendSectionTerms(text, '增长迅速'),
      median_price: extractTrendNumber(text, /\*\*中位数价格\*\*：¥?([-\d.]+)/),
      recent_motion: extractTrendRecentMotion(text),
      scale_label: scaleLabel || scaleLine,
      supply_ratio: extractTrendNumber(text, /\*\*供需关系\*\*：供需比\s*([-\d.]+)/),
      yoy: extractTrendNumber(text, /\*\*年同比增长\*\*：([-\d.]+)/),
    }

    return {
      assessment: buildTrendMarketAssessment(trendInfo),
      product,
      suggestion: buildTrendUserSuggestion(trendInfo, deepOpportunities),
    }
  }

  private async enrichOpportunityWithLiveMarket(
    summary: ChannelSummary,
    productOverview: ProductOverview,
    opportunity: Opportunity,
    timeoutSeconds = 12,
  ): Promise<Opportunity> {
    const seedContext = buildShopDailySeedContext(summary, opportunity, productOverview)
    const seeds = seedContext.seeds
    if (seeds.length === 0) return opportunity

    let opportunitiesData: Record<string, unknown> = {}
    try {
      const result = await this.opportunitiesService.fetchOpportunities(timeoutSeconds)
      opportunitiesData = result.data
    } catch {
      return opportunity
    }

    const candidates = flattenOpportunityCandidates(opportunitiesData)
    if (candidates.length === 0) return opportunity

    const scored = candidates.map((candidate) => ({
      candidate,
      score: shopDailyOpportunityScore(candidate, seedContext),
    }))
    const rankedCandidates = scored
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 2)
      .map((item) => ({...item.candidate, score: Math.round(item.score * 100) / 100}))

    let bestCandidate = scored[0].candidate
    let bestScore = scored[0].score
    for (const item of scored.slice(1)) {
      if (item.score > bestScore) {
        bestCandidate = item.candidate
        bestScore = item.score
      }
    }

    if (bestScore < 42) return opportunity

    const preciseQuery = pickPreciseQuery(
      bestCandidate,
      seeds,
      opportunity.queries.length > 0 ? opportunity.queries : productOverview.main_products,
    )

    const enriched: Opportunity = {
      ...opportunity,
      competition: estimateCompetition(bestCandidate),
      matched_platform: bestCandidate.platform,
      matched_platform_label: bestCandidate.platform_label,
      matched_topic: bestCandidate.topic,
      queries:
        preciseQuery.length > 0 ? [preciseQuery] : opportunity.queries.slice(0, 1),
      raw: {
        matched_opportunity: bestCandidate,
        ranked_candidates: rankedCandidates,
        seed_context: seedContext,
        source: 'opportunities_live_match',
      },
      source: 'opportunities_live_match',
      trend: bestCandidate.signal || opportunity.trend,
    }

    if (!isUserVisible(enriched.category)) enriched.category = seeds[0]
    if (!isUserVisible(enriched.price_band)) enriched.price_band = ''
    return enriched
  }

  private async buildUserContext(): Promise<Record<string, unknown>> {
    const snapshot = this.store.loadLatestSearchSnapshot()
    const products = isRecord(snapshot.products) ? snapshot.products : {}

    const prices: number[] = []
    const categoryCounts: Record<string, number> = {}
    const topProducts: Array<{price: unknown; sales: number; title: string}> = []

    for (const product of Object.values(products)) {
      if (!isRecord(product)) continue
      const price = safeFloat(product.price)
      if (price !== null) prices.push(price)

      const stats = isRecord(product.stats) ? product.stats : {}
      const category = String(stats.categoryName ?? '').trim()
      if (category) categoryCounts[category] = (categoryCounts[category] ?? 0) + 1
      topProducts.push({
        price: product.price ?? '-',
        sales: parseVolume(stats.last30DaysSales),
        title: stringifyValue(product.title, '未知商品'),
      })
    }

    topProducts.sort((left, right) => right.sales - left.sales)
    let category = ''
    let categoryCount = -1
    for (const [key, count] of Object.entries(categoryCounts)) {
      if (count > categoryCount) {
        category = key
        categoryCount = count
      }
    }

    const latestChannel = normalizeChannel(snapshot.channel)
    const latestQuery = stringifyValue(snapshot.query, '')

    let boundShops: Array<Record<string, unknown>> = []
    try {
      const shopStatus = await this.shopsService.checkShopStatus()
      boundShops = shopStatus.valid.map((shop) => {
        const normalizedChannel = normalizeChannel(shop.channel)
        return {
          channel: normalizedChannel,
          channel_label: channelLabel(normalizedChannel),
          code: shop.code,
          is_authorized: shop.isAuthorized,
          name: shop.name,
        }
      })
    } catch {
      boundShops = []
    }

    const preferredChannels = dedupeList([
      ...boundShops.map((shop) => shop.channel),
      ...(latestChannel ? [latestChannel] : []),
    ])

    const priceBand =
      prices.length > 0
        ? `${formatPriceValue(Math.min(...prices))}-${formatPriceValue(Math.max(...prices))}元`
        : '待确认'

    return {
      bound_shops: boundShops,
      latest_search: {
        category: category || latestQuery || '待确认',
        channel: latestChannel,
        channel_label: latestChannel ? channelLabel(latestChannel) : '',
        data_id: typeof snapshot.data_id === 'string' ? snapshot.data_id : '',
        price_band: priceBand,
        product_count: Object.keys(products).length,
        query: latestQuery,
        snapshot_file: typeof snapshot._snapshot_file === 'string' ? snapshot._snapshot_file : '',
        top_titles: topProducts.slice(0, 3).map((item) => item.title),
      },
      preferred_channels: preferredChannels,
    }
  }

  private async buildFallbackResult(
    opportunitiesTimeout: number,
    fallbackReason: string,
  ): Promise<{data: Record<string, unknown>; markdown: string}> {
    const userContext = await this.buildUserContext()

    let opportunitiesData: Record<string, unknown> = {}
    try {
      const result = await this.opportunitiesService.fetchOpportunities(opportunitiesTimeout)
      opportunitiesData = result.data
    } catch {
      opportunitiesData = {}
    }

    const opportunity = fallbackOpportunityFromContext(userContext, opportunitiesData)
    const recommendations = buildFallbackRecommendations(userContext, opportunity)
    const analysisPayload = buildFallbackAnalysisPayload(
      userContext,
      opportunity,
      recommendations,
      fallbackReason,
    )
    const preferredChannels = Array.isArray(userContext.preferred_channels)
      ? userContext.preferred_channels.filter((channel): channel is string => typeof channel === 'string')
      : []
    const fallbackSummary: ReportSummary = {
      rows: preferredChannels.map((channel) => ({channel, channel_label: channelLabel(channel)})),
    }
    const fallbackProductOverview: ProductOverview = {
      active_products: [],
      main_products: isUserVisible(opportunity.category) ? [opportunity.category] : [],
      seed_queries: [],
      yesterday_active_products: [],
    }
    const markdown = await this.buildShopDailyReportMarkdown(
      fallbackSummary,
      opportunity,
      fallbackProductOverview,
      recommendations,
    )

    return {
      data: {
        analysis_payload: analysisPayload,
        channels: [],
        fallback_reason: fallbackReason,
        mode: 'opportunities_fallback',
        opportunity,
        product_overview: fallbackProductOverview,
        raw: {},
        recommendations,
        summary: {
          concentration_pct: 0,
          dominant_channel: preferredChannels[0] ?? '',
          exec_summary_hint: (
            `建议围绕“${opportunity.matched_topic || opportunity.category || '核心类目'}”` +
            `在 ${preferredChannels[0] ? channelLabel(preferredChannels[0]) : '主渠道'} 先测试。`
          ).slice(0, 200),
          fastest_channel: '',
          growth_quality_hint: '建议先用推荐 Query 小规模测款，优先看点击率、转化率和加购率的联动表现。',
          risk_warning_hint: '避免一次性铺太多 SKU，先保留 2-4 个核心 Query 做精细化验证。',
          structure: '基于搜索记录与实时商机生成的选品策略',
          total_gmv: null,
        },
        user_context: userContext,
      },
      markdown,
    }
  }
}

// buildAnalysisPayload 只依赖解析后的结构, 保持为纯函数
function buildAnalysisPayload(
  summary: ChannelSummary,
  opportunity: Opportunity,
  productOverview: ProductOverview,
): Record<string, unknown> {
  const activeProducts =
    productOverview.active_products.length > 0
      ? productOverview.active_products
      : productOverview.yesterday_active_products
  const mainProducts = productOverview.main_products
  const storeInput = {
    active_products: activeProducts,
    main_products: mainProducts,
  }
  const opportunityInput = {
    competition: opportunity.competition,
    main_product: opportunity.category,
    main_products: mainProducts.length > 0 ? mainProducts : opportunity.queries,
    market_platform: opportunity.matched_platform_label ?? '',
    market_query: opportunity.queries[0] ?? '',
    market_topic: opportunity.matched_topic ?? '',
    price_band: opportunity.price_band,
    product_signal: opportunity.trend,
  }
  const derivedMetrics = {
    active_product_count: activeProducts.length,
    active_products: activeProducts,
    analysis_mode: 'product_snapshot',
    main_product_count: mainProducts.length,
    main_products: mainProducts,
    market_platform: opportunity.matched_platform_label ?? '',
    market_topic: opportunity.matched_topic ?? '',
    structure: summary.structure,
  }

  return {
    derived_metrics: derivedMetrics,
    input: storeInput,
    input_text: JSON.stringify(storeInput, undefined, 2),
    oppo: opportunityInput,
    oppo_text: JSON.stringify(opportunityInput, undefined, 2),
  }
}
