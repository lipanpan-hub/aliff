// 1688 API 请求签名: HMAC-SHA256 + 自定义 x-csk-* 头

import {createHash, createHmac, randomUUID} from 'node:crypto'

import {SHOP1688_SKILL_VERSION} from './constants.js'
import type {AkKeys} from './types.js'

// 对 body 求 MD5 并 Base64 编码
function getContentMd5(body: string): string {
  if (!body) return ''
  return createHash('md5').update(body, 'utf8').digest('base64')
}

// 规范化资源路径: key 升序、同名 value 升序, 再逐项编码
function getCanonicalizedResource(uri: string): string {
  const parsedUri = new URL(uri, 'http://shop1688.local')
  const uniqueKeys = [...new Set(parsedUri.searchParams.keys())].sort()

  const canonicalQuery: string[] = []
  for (const key of uniqueKeys) {
    const sortedValues = [...parsedUri.searchParams.getAll(key)].sort()
    for (const value of sortedValues) {
      canonicalQuery.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    }
  }

  return canonicalQuery.length === 0
    ? parsedUri.pathname
    : `${parsedUri.pathname}?${canonicalQuery.join('&')}`
}

/**
 * 构建带签名的请求头。
 *
 * @param method - HTTP 方法
 * @param uri - 请求路径(含查询参数)
 * @param body - 请求体 JSON 字符串
 * @param contentType - Content-Type
 * @param akKeys - AK 标识与密钥
 */
export function buildSignedHeaders(
  method: string,
  uri: string,
  body: string,
  contentType: string,
  akKeys: AkKeys,
  skillVersion = SHOP1688_SKILL_VERSION,
): Record<string, string> {
  // #region 基础安全参数
  const timestamp = String(Math.floor(Date.now() / 1000))
  const nonce = randomUUID().replaceAll('-', '').slice(0, 8)
  const contentMd5 = getContentMd5(body)

  const cskHeaders: Record<string, string> = {
    'x-csk-ak': akKeys.akId,
    'x-csk-time': timestamp,
    'x-csk-nonce': nonce,
    'x-csk-content-md5': contentMd5,
    'x-csk-version': skillVersion,
  }
  // #endregion

  // #region 组装待签名串
  const sortedCskKeys = Object.keys(cskHeaders).sort()
  const canonicalizedHeaders = sortedCskKeys
    .map((key) => `${key.toLowerCase()}:${cskHeaders[key].trim()}\n`)
    .join('')

  const stringToSign =
    method.toUpperCase() +
    '\n' +
    contentMd5 +
    '\n' +
    contentType +
    '\n' +
    timestamp +
    '\n' +
    canonicalizedHeaders +
    getCanonicalizedResource(uri)
  // #endregion

  const signature = createHmac('sha256', akKeys.akSecret).update(stringToSign, 'utf8').digest('base64')

  return {
    'Content-Type': contentType,
    'x-csk-sign': signature,
    ...cskHeaders,
  }
}
