// 商机热榜服务

import {Shop1688ServiceError} from '../errors.js'
import type {Shop1688HttpClient} from '../http-client.js'
import {isRecord} from '../types.js'

export interface OpportunitiesRunResult {
  data: Record<string, unknown>
  markdown: string
}

function formatDetail(title: string, detail: unknown, maxTopics = 3): string[] {
  if (!Array.isArray(detail) || detail.length === 0) return []

  const lines = [`**${title} Top ${maxTopics}**`]
  for (const item of detail.slice(0, maxTopics)) {
    if (!isRecord(item)) continue
    lines.push(`- ${item.rank ?? '-'}. ${item.topic ?? '-'}`)
  }

  return lines
}

function buildMarkdown(bizData: Record<string, unknown>): string {
  if (Object.keys(bizData).length === 0) return '未返回商机数据。'

  const parts: string[] = ['## 商机热榜']
  for (const [platform, platformData] of Object.entries(bizData)) {
    if (!isRecord(platformData)) continue
    parts.push(`\n### ${platform}`)

    const trend = isRecord(platformData.trend) ? platformData.trend : {}
    const hot = isRecord(platformData.hot) ? platformData.hot : {}
    const trendLines = formatDetail('趋势', trend.detail)
    const hotLines = formatDetail('热度', hot.detail)

    if (trendLines.length > 0) parts.push(trendLines.join('\n'))
    if (hotLines.length > 0) parts.push(hotLines.join('\n'))
  }

  return parts.join('\n\n')
}

export class OpportunitiesService {
  private readonly client: Shop1688HttpClient

  constructor(client: Shop1688HttpClient) {
    this.client = client
  }

  async fetchOpportunities(timeoutSeconds = 20): Promise<OpportunitiesRunResult> {
    const model = await this.client.post(
      '/1688claw/skill/workflow',
      {code: 'offer_opportunity'},
      timeoutSeconds,
    )

    const bizData = model.bizData
    if (bizData === null || bizData === undefined) {
      throw new Shop1688ServiceError('商机接口返回为空')
    }

    const data = isRecord(bizData) ? bizData : {}
    return {data, markdown: buildMarkdown(data)}
  }
}
