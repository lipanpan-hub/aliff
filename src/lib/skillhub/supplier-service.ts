// 1688 找供应商服务: 关键词查询供应商/工厂信息并格式化

import type {Shop1688HttpClient} from '../shop1688/http-client.js'

export interface SupplierInfo {
  companyName: string
  companyUrl: string
  cooperationMode: string[]
  factoryLevel: string
  factoryType: string[]
  location: string
  monthlyOrders: number
  recTags: string[]
  satisfiedRate: string
  score: number
  services: string[]
  supportProofing: boolean
}

export interface SupplierQueryResult {
  data: {factories: SupplierInfo[]}
  markdown: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

// 解析 JSON 数组字段, 兼容后端已返回数组的情况
function parseJsonArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== 'string' || !value) return []

  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function readText(source: Record<string, unknown>, key: string): string {
  const value = source[key]
  if (value === null || value === undefined) return ''
  return String(value)
}

// 从 RETRIEVAL 阶段取工厂列表
function findRetrievalFactories(candidates: unknown): Record<string, unknown>[] {
  if (!Array.isArray(candidates)) return []

  for (const candidate of candidates) {
    if (!isRecord(candidate) || candidate.currentPhase !== 'RETRIEVAL') continue
    const responseData = candidate.responseData
    if (!isRecord(responseData) || !Array.isArray(responseData.data)) continue
    const factories = responseData.data.filter((item) => isRecord(item))
    if (factories.length > 0) return factories
  }

  return []
}

function extractFactories(response: Record<string, unknown>): Record<string, unknown>[] {
  const topLevel = findRetrievalFactories(response.originResponses)
  if (topLevel.length > 0) return topLevel

  const result = isRecord(response.data) ? response.data.result : undefined
  const nested = isRecord(result) ? findRetrievalFactories(result.originResponses) : []
  if (nested.length > 0) return nested

  return isRecord(result) ? findRetrievalFactories(result.model) : []
}

export class SupplierService {
  private readonly client: Shop1688HttpClient

  constructor(client: Shop1688HttpClient) {
    this.client = client
  }

  async searchSuppliers(query: string): Promise<SupplierQueryResult> {
    // 供应商接口返回结构不固定, 客户端保留完整响应体
    const response = await this.client.post('/api/1688_source_suppliers/1.0.0', {query}, 60)
    const factories = this.extractSupplierInfos(response)
    return {data: {factories}, markdown: this.formatSuppliers(factories)}
  }

  // #region 数据提取
  private extractSupplierInfos(response: Record<string, unknown>): SupplierInfo[] {
    const suppliers: SupplierInfo[] = []

    for (const factory of extractFactories(response)) {
      const extInfos = isRecord(factory.extInfos) ? factory.extInfos : {}
      const companyName = readText(factory, 'companyName')
      const cooperationMode = parseJsonArray(extInfos.oem_mode)
      const services = parseJsonArray(extInfos.manufacture_type)

      // 关键信息缺失的记录直接过滤, 避免展示不完整供应商
      if (!companyName || cooperationMode.length === 0 || services.length === 0) continue

      const province = readText(extInfos, 'reg_prov_name')
      const city = readText(extInfos, 'reg_city_name')
      const monthlyOrders = Number(extInfos.pay_ord_byr_cnt_1m_004 ?? 0)

      suppliers.push({
        companyName,
        companyUrl: readText(factory, 'companyUrl'),
        cooperationMode,
        factoryLevel: readText(extInfos, 'factory_level'),
        factoryType: parseJsonArray(extInfos.factory_type_tag),
        location: `${province}${city}`,
        monthlyOrders: Number.isFinite(monthlyOrders) ? monthlyOrders : 0,
        recTags: parseJsonArray(extInfos.rec_tags),
        satisfiedRate: readText(extInfos, 'satisfied_rate_std_001'),
        score: Number(factory.score ?? 0),
        services,
        supportProofing: readText(extInfos, 'is_proofing') === 'Y',
      })
    }

    return suppliers
  }
  // #endregion

  // #region 结果格式化
  private formatSuppliers(suppliers: SupplierInfo[]): string {
    if (suppliers.length === 0) return '未找到供应商信息'

    const parts = [`找到 ${suppliers.length} 家供应商\n`]
    for (const [index, supplier] of suppliers.entries()) {
      const lines = [`---\n\n### 供应商 ${index + 1}\n`]
      lines.push(
        supplier.companyUrl
          ? `- 公司名称: [${supplier.companyName}](${supplier.companyUrl})`
          : `- 公司名称: ${supplier.companyName}`,
      )
      if (supplier.location) lines.push(`- 所在地区: ${supplier.location}`)

      const factoryInfo = [supplier.factoryLevel, supplier.factoryType.join(', ')].filter(Boolean)
      if (factoryInfo.length > 0) lines.push(`- 工厂信息: ${factoryInfo.join(', ')}`)
      if (supplier.recTags.length > 0) lines.push(`- 推荐标签: ${supplier.recTags.join(', ')}`)

      const indicators = [
        supplier.satisfiedRate,
        supplier.monthlyOrders ? `月订单${supplier.monthlyOrders}单` : '',
        supplier.supportProofing ? '支持打样' : '',
      ].filter(Boolean)
      if (indicators.length > 0) lines.push(`- 服务指标: ${indicators.join(', ')}`)

      lines.push(`- 合作方式: ${supplier.cooperationMode.join(', ')}`, `- 服务: ${supplier.services.join(', ')}`)
      parts.push(`${lines.join('\n')}\n`)
    }

    return parts.join('\n')
  }
  // #endregion
}
