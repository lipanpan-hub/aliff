// 趋势洞察服务

import {Shop1688ParamError, Shop1688ServiceError} from '../errors.js'
import type {Shop1688HttpClient} from '../http-client.js'

export interface TrendRunResult {
  data: Record<string, unknown>
  markdown: string
  queryUsed: string
}

export class TrendService {
  private readonly client: Shop1688HttpClient

  constructor(client: Shop1688HttpClient) {
    this.client = client
  }

  async fetchTrend(query: string, timeoutSeconds = 25): Promise<TrendRunResult> {
    if (!query) throw new Shop1688ParamError('query 不能为空')

    const model = await this.client.post(
      '/1688claw/skill/workflow',
      {bizParams: {query}, code: 'offer_hot'},
      timeoutSeconds,
    )

    const bizData = model.bizData
    if (bizData === null || bizData === undefined) {
      throw new Shop1688ServiceError('趋势接口返回为空')
    }

    const body =
      typeof bizData === 'string'
        ? bizData
        : '```json\n' + JSON.stringify(bizData, undefined, 2) + '\n```'

    return {
      data: {query_used: query, raw: bizData},
      markdown: `关键词：${query}\n\n${body}`,
      queryUsed: query,
    }
  }
}
