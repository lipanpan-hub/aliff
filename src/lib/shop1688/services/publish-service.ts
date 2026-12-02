// 铺货服务: 把选品商品提交到下游店铺

import {CHANNEL_MAP, PUBLISH_LIMIT} from '../constants.js'
import {Shop1688Error} from '../errors.js'
import type {Shop1688HttpClient} from '../http-client.js'
import {createDataId, type Shop1688SnapshotStore} from '../snapshot-store.js'
import {isRecord, type Shop1688PublishResult} from '../types.js'

import type {ShopsService} from './shops-service.js'

const ERROR_MESSAGES: Record<string, string> = {
  '210': '有部分提交失败，请前往【1688AI版-分销管理-铺货失败】查看明细',
  '500': '三方工具服务请求错误，请稍后重试',
  '511': '下游店铺授权信息失效，请重新授权',
  '512': '您未完成铺货设置，请先完成铺货设置',
}

export interface PublishRunResult {
  apiRequest: null | Record<string, unknown>
  apiResponse: unknown
  data: Record<string, unknown>
  markdown: string
  originCount: number
  result: Shop1688PublishResult
  success: boolean
}

interface PublishApiOutcome {
  apiRequest: null | Record<string, unknown>
  apiResponse: unknown
  result: Shop1688PublishResult
}

// 优先取 mcd.data.outShops[0].errorCode, 没有则降级到 mcd.errorCode
function parseErrorCode(mcd: Record<string, unknown>): string {
  let mcdData: Record<string, unknown> = {}
  if (typeof mcd.data === 'string' && mcd.data) {
    try {
      const parsed = JSON.parse(mcd.data) as unknown
      if (isRecord(parsed)) mcdData = parsed
    } catch {
      // 非合法 JSON 时按空对象处理
    }
  }

  const outShops = mcdData.outShops
  if (Array.isArray(outShops) && outShops.length > 0) {
    const firstShop = outShops[0]
    if (isRecord(firstShop) && firstShop.errorCode) return String(firstShop.errorCode)
  }

  return mcd.errorCode ? String(mcd.errorCode) : ''
}

function formatPublishResult(
  result: Shop1688PublishResult,
  shopName = '',
  originCount = 0,
): string {
  const lines = ['## 铺货结果\n']
  if (shopName) lines.push(`**目标店铺**: ${shopName}\n`)

  const submittedCount = result.submittedCount
  if (originCount > PUBLISH_LIMIT) {
    lines.push(`- ⚠️ 检测到商品总数 ${originCount}，按接口限制仅提交前 ${PUBLISH_LIMIT} 个\n`)
  }

  if (result.success && !result.errorCode) {
    lines.push(
      `✅ 共 ${submittedCount} 个商品，已全部提交成功！`,
      '请前往【下游店铺-铺货成功】查看明细。',
    )
    return lines.join('\n')
  }

  switch (result.errorCode) {
    case '210': {
      lines.push(
        `⚠️ 共 ${submittedCount} 个商品，部分提交成功，有部分失败。`,
        '可前往【分销管理-铺货失败】查看明细。',
      )

      break
    }

    case '511': {
      lines.push(
        `❌ **铺货失败**（共 ${submittedCount} 个商品）`,
        `\n**原因**：${result.errorMessage}`,
        '\n**建议**：请重新授权后重试。',
      )

      break
    }

    case '512': {
      lines.push(
        `❌ **铺货失败**（共 ${submittedCount} 个商品）`,
        `\n**原因**：${result.errorMessage}`,
        '\n**建议**：请先完成铺货设置后重试。',
      )

      break
    }

    default: {
      lines.push(`❌ **铺货失败**（共 ${submittedCount} 个商品）`)
      if (result.errorMessage) lines.push(`\n**原因**：${result.errorMessage}`)
      lines.push('\n**建议**：', '1. 检查店铺授权是否过期', '2. 确认商品信息完整', '3. 稍后重试')
    }
  }

  return lines.join('\n')
}

// 清洗并去重商品 ID, 保留顺序
export function normalizeItemIds(rawItemIds: string[]): string[] {
  const seen = new Set<string>()
  const cleaned: string[] = []
  for (const itemId of rawItemIds) {
    if (!itemId || seen.has(itemId)) continue
    seen.add(itemId)
    cleaned.push(itemId)
  }

  return cleaned
}

export class PublishService {
  private readonly client: Shop1688HttpClient
  private readonly store: Shop1688SnapshotStore
  private readonly shopsService: ShopsService

  constructor(client: Shop1688HttpClient, store: Shop1688SnapshotStore, shopsService: ShopsService) {
    this.client = client
    this.store = store
    this.shopsService = shopsService
  }

  loadProductsByDataId(dataId: string): null | string[] {
    return this.store.loadProductsByDataId(dataId)
  }

  // 正式铺货后保留排查快照
  saveRunSnapshot(result: PublishRunResult, shopCode: string, dataId: string): void {
    this.store.savePublishSnapshot({
      api_request: result.apiRequest,
      api_response: result.apiResponse,
      cli_output: {data: result.data, markdown: result.markdown, success: result.success},
      meta: {dry_run: false, search_data_id: dataId, shop_code: shopCode},
      time: createDataId(),
    })
  }

  async publishWithCheck(itemIds: string[], shopCode: string, dryRun = false): Promise<PublishRunResult> {
    const shops = await this.shopsService.listBoundShops()
    const targetShop = shops.find((shop) => shop.code === shopCode)

    if (!targetShop) {
      return this.buildBlockedResult('❌ 店铺不存在，请检查店铺代码。', '店铺不存在', itemIds.length)
    }

    if (!targetShop.isAuthorized) {
      return this.buildBlockedResult(
        `❌ 店铺「${targetShop.name}」授权已过期，请在1688 AI版APP中重新授权。`,
        '授权过期',
        itemIds.length,
      )
    }

    const originCount = itemIds.length

    if (dryRun) {
      const previewCount = Math.min(originCount, PUBLISH_LIMIT)
      const channel = CHANNEL_MAP[targetShop.channel] ?? ''
      const apiPreview = {
        _note: 'dry_run，未调用铺货 API',
        channel,
        offerIdList: itemIds.slice(0, PUBLISH_LIMIT).join(','),
        shopCode,
      }
      const markdown = [
        '## 铺货预检查结果\n',
        `✅ 店铺校验通过：${targetShop.name}`,
        `- 来源商品数：${originCount}`,
        `- 实际将提交：${previewCount}`,
        ...(originCount > PUBLISH_LIMIT
          ? [`- ⚠️ 超出接口限制，仅会提交前 ${PUBLISH_LIMIT} 个`]
          : []),
        '\n确认后去掉 `--dry-run` 执行正式铺货。',
      ].join('\n')

      return {
        apiRequest: apiPreview,
        apiResponse: null,
        data: {
          confirm_prompt: `确认铺货 ${previewCount} 个商品到目标店铺？去掉 --dry-run 执行正式铺货。`,
          dry_run: true,
          error_code: '',
          origin_count: originCount,
          risk_level: 'write',
          submitted_count: previewCount,
          success: true,
        },
        markdown,
        originCount,
        result: {errorCode: '', errorMessage: '', submittedCount: previewCount, success: true},
        success: true,
      }
    }

    const channel = CHANNEL_MAP[targetShop.channel]
    if (!channel) {
      return this.buildBlockedResult(
        `❌ 店铺「${targetShop.name}」的渠道「${targetShop.channel}」无法识别，请联系客服确认。`,
        `未知渠道: ${targetShop.channel}`,
        originCount,
      )
    }

    const outcome = await this.publishItems(itemIds, shopCode, channel)
    const submittedCount = Math.min(originCount, PUBLISH_LIMIT)
    return {
      apiRequest: outcome.apiRequest,
      apiResponse: outcome.apiResponse,
      data: {
        dry_run: false,
        error_code: outcome.result.errorCode,
        origin_count: originCount,
        risk_level: 'write',
        submitted_count: submittedCount,
        success: outcome.result.success,
      },
      markdown: formatPublishResult(outcome.result, targetShop.name, originCount),
      originCount,
      result: outcome.result,
      success: outcome.result.success,
    }
  }

  private buildBlockedResult(markdown: string, errorMessage: string, originCount: number): PublishRunResult {
    return {
      apiRequest: null,
      apiResponse: null,
      data: {
        error_code: '',
        origin_count: originCount,
        submitted_count: 0,
        success: false,
      },
      markdown,
      originCount,
      result: {errorCode: '', errorMessage, submittedCount: 0, success: false},
      success: false,
    }
  }

  private async publishItems(
    itemIds: string[],
    shopCode: string,
    channel: string,
  ): Promise<PublishApiOutcome> {
    const submittedCount = Math.min(itemIds.length, PUBLISH_LIMIT)
    const requestBody: Record<string, unknown> = {
      channel,
      offerIdList: itemIds.slice(0, PUBLISH_LIMIT).join(','),
      shopCode,
    }

    let model: Record<string, unknown>
    try {
      model = await this.client.post('/1688claw/skill/distributingoffer', requestBody, 60)
    } catch (error) {
      const message = error instanceof Shop1688Error ? error.message : String(error)
      return {
        apiRequest: requestBody,
        apiResponse: {_error_type: (error as Error).name, _skill_error: message},
        result: {errorCode: '', errorMessage: message, submittedCount, success: false},
      }
    }

    const mcd = isRecord(model.mcd) ? model.mcd : {}
    const bizSuccess = mcd.bizSuccess === true
    const errorCode = parseErrorCode(mcd)

    // 全量成功: bizSuccess=true 且无异常 errorCode(空 / "0")
    const isSuccess = bizSuccess && (errorCode === '' || errorCode === '0')
    if (isSuccess) {
      return {
        apiRequest: requestBody,
        apiResponse: model,
        result: {errorCode: '', errorMessage: '', submittedCount, success: true},
      }
    }

    // 部分失败(210)归为 success=true, 其余归为 success=false
    if (errorCode === '210') {
      return {
        apiRequest: requestBody,
        apiResponse: model,
        result: {
          errorCode,
          errorMessage: ERROR_MESSAGES['210'],
          submittedCount,
          success: true,
        },
      }
    }

    return {
      apiRequest: requestBody,
      apiResponse: model,
      result: {
        errorCode,
        errorMessage: ERROR_MESSAGES[errorCode] ?? '铺货失败，请重试',
        submittedCount,
        success: false,
      },
    }
  }
}
