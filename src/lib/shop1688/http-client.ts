// 1688 通用 HTTP 客户端: 签名注入、自动重试、统一错误映射

import {request} from 'node:https'

import {SHOP1688_BASE_URL, SHOP1688_SKILL_VERSION} from './constants.js'
import {
  Shop1688AuthError,
  Shop1688Error,
  Shop1688ParamError,
  Shop1688RateLimitError,
  Shop1688ServiceError,
} from './errors.js'
import {buildSignedHeaders} from './signer.js'
import type {AkKeys} from './types.js'

const MAX_RETRIES = 3
const RETRY_DELAY_BASE_MS = 1000

interface HttpResponsePayload {
  status: number
  text: string
}

export interface Shop1688HttpClientOptions {
  akKeys: AkKeys | null
  // 网关地址, 默认 ainext 网关
  baseUrl?: string
  // 响应中业务数据所在字段; 为空串时返回完整响应体
  payloadKey?: string
  // x-csk-version 签名版本, 需与上游 skill 保持一致
  skillVersion?: string
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

// HTTP 状态码 -> 领域异常
function mapHttpStatus(status: number): never {
  if (status === 401) throw new Shop1688AuthError('签名无效或已过期（401）')
  if (status === 429) throw new Shop1688RateLimitError('请求被限流（429），请稍后重试')
  if (status === 400) throw new Shop1688ParamError('请求参数不合法（400）')
  throw new Shop1688ServiceError(`HTTP 错误 ${status}`)
}

// HTTP 200 但 success=false 的业务错误 -> 领域异常
function mapBusinessError(result: Record<string, unknown>): never {
  const msgCode = String(result.msgCode ?? '')
  const msgInfo = result.msgInfo
  const normalizedCode = /\b(400|401|429|500)\b/.exec(msgCode)?.[1] ?? ''

  if (normalizedCode === '401') throw new Shop1688AuthError('签名无效（401）')
  if (normalizedCode === '429') throw new Shop1688RateLimitError('请求被限流（429）')
  if (normalizedCode === '400') throw new Shop1688ParamError('请求参数不合法（400）')
  if (normalizedCode === '500') throw new Shop1688ServiceError('服务异常（500），请稍后重试')

  const detail = msgInfo ?? (msgCode || '未知业务错误')
  throw new Shop1688ServiceError(String(detail))
}

/**
 * 1688 API 客户端(门面)。
 *
 * 对外只暴露 post(), 屏蔽签名、HTTP、重试与错误映射细节。
 */
export class Shop1688HttpClient {
  private readonly akKeys: AkKeys | null
  private readonly baseUrl: string
  private readonly payloadKey: string
  private readonly skillVersion: string

  constructor(options: Shop1688HttpClientOptions) {
    this.akKeys = options.akKeys
    this.baseUrl = options.baseUrl ?? SHOP1688_BASE_URL
    this.payloadKey = options.payloadKey ?? 'model'
    this.skillVersion = options.skillVersion ?? SHOP1688_SKILL_VERSION
  }

  /**
   * 发起 POST 请求。
   *
   * @param path - API 路径, 如 /1688claw/skill/searchoffer
   * @param body - 请求体(会被 JSON 序列化)
   * @param timeoutSeconds - 单次请求超时秒数
   * @returns 响应中的 model 字段
   */
  async post(
    path: string,
    body: Record<string, unknown> = {},
    timeoutSeconds = 30,
  ): Promise<Record<string, unknown>> {
    if (!this.akKeys?.akId || !this.akKeys.akSecret) {
      throw new Shop1688AuthError('AK 未配置')
    }

    const bodyText = JSON.stringify(body)
    const headers = buildSignedHeaders(
      'POST',
      path,
      bodyText,
      'application/json',
      this.akKeys,
      this.skillVersion,
    )
    const url = new URL(`${this.baseUrl}${path}`)

    // #region 仅对网络异常重试, 业务/HTTP 错误直接抛出
    let lastErrorMessage = ''
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const response = await this.sendOnce(url, bodyText, headers, timeoutSeconds * 1000)
        return this.parseResponse(response)
      } catch (error) {
        if (error instanceof Shop1688Error) throw error

        lastErrorMessage = error instanceof Error ? error.message : String(error)
        if (attempt < MAX_RETRIES - 1) {
          const retryDelayMs = Math.min(RETRY_DELAY_BASE_MS * (2 ** attempt), 10_000)
          await delay(retryDelayMs)
        }
      }
    }

    throw new Shop1688ServiceError(`网络异常，已重试${MAX_RETRIES}次: ${lastErrorMessage}`)
    // #endregion
  }

  private parseResponse(response: HttpResponsePayload): Record<string, unknown> {
    if (response.status === 0 || response.status >= 400) mapHttpStatus(response.status)

    let parsed: unknown
    try {
      parsed = JSON.parse(response.text)
    } catch {
      throw new Shop1688ServiceError('接口响应不是合法 JSON')
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Shop1688ServiceError('API 返回结构异常')
    }

    const result = parsed as Record<string, unknown>
    if (result.success === false) mapBusinessError(result)

    // payloadKey 为空时返回完整响应, 供结构不固定的接口自行解析
    const payload = this.payloadKey ? (result[this.payloadKey] ?? {}) : result
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Shop1688ServiceError('API 返回结构异常（业务数据不是对象）')
    }

    return payload as Record<string, unknown>
  }

  private sendOnce(
    url: URL,
    bodyText: string,
    headers: Record<string, string>,
    timeoutMs: number,
  ): Promise<HttpResponsePayload> {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          headers: {...headers, 'Content-Length': Buffer.byteLength(bodyText)},
          hostname: url.hostname,
          method: 'POST',
          path: `${url.pathname}${url.search}`,
          port: url.port || 443,
        },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (chunk: Buffer) => chunks.push(chunk))
          res.on('end', () => {
            resolve({status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString('utf8')})
          })
        },
      )

      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error(`请求超时(${timeoutMs}ms)`))
      })
      req.on('error', reject)
      req.end(bodyText)
    })
  }
}
