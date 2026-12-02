// 88 生意通采购单服务: 账号、采购单查询与交易类写操作

import type {Shop1688HttpClient} from '../shop1688/http-client.js'
import {Shop1688ParamError} from '../shop1688/errors.js'

import {
  CONTRACT_ROLE_LABELS,
  CONTRACT_STATUS_LABELS,
  SIGN_STATUS_LABELS,
  SKILLHUB_SITE,
  SUBJECT_TYPE_LABELS,
  TRADE_SKILL_NAME,
  TRADE_SKILL_VERSION,
} from './constants.js'

export interface TradeResult {
  data: Record<string, unknown>
  markdown: string
}

export interface PurchaseItemInput {
  productName?: unknown
  productSpec?: unknown
  quantity?: unknown
  unitPrice?: unknown
}

// 格式化后的采购单项(接口要求携带 class 标识)
interface PurchaseItemPayload {
  class: string
  productName: string
  productSpec?: string
  quantity: number
  subtotal: string
  unitPrice: string
}

function pickText(source: Record<string, unknown>, key: string, fallback = '-'): string {
  const value = source[key]
  if (value === null || value === undefined || value === '') return fallback
  return String(value)
}

function formatLabel(labels: Record<string, string>, value: unknown): string {
  const key = String(value ?? '')
  return labels[key] ?? (key || '-')
}

// 金额按分四舍五入, 避免浮点尾差
function toAmountText(amount: number): string {
  return (Math.round(amount * 100) / 100).toFixed(2)
}

export class TradeService {
  private readonly client: Shop1688HttpClient

  constructor(client: Shop1688HttpClient) {
    this.client = client
  }

  // #region 查询类
  async queryAccount(): Promise<TradeResult> {
    const data = await this.post('/api/SYT_QUERY_USER_INFO/1.0.0')
    return {data, markdown: this.formatAccount(data)}
  }

  async listContracts(role: string, page: number, size: number): Promise<TradeResult> {
    const data = await this.post('/api/SYT_PAGE_QUERY_CONTRACT/1.0.0', {
      contractRole: role,
      contractType: 'PURCHASE_ORDER',
      pageIndex: page,
      pageSize: size,
    })
    return {data, markdown: this.formatContractList(data)}
  }

  async getContractDetail(draftNo: string): Promise<TradeResult> {
    const data = await this.post('/api/SYT_QUERY_CONTRACT/1.0.0', {draftNo})
    return {data, markdown: this.formatContractDetail(data)}
  }

  async getContractSummary(): Promise<TradeResult> {
    const data = await this.post('/api/SYT_QUERY_CONTRACT_SUMMARY/1.0.0')
    return {data, markdown: this.formatContractSummary(data)}
  }
  // #endregion

  // #region 写操作
  async createOrder(
    role: string,
    counterpartyName: string,
    purchaseItems: PurchaseItemInput[],
  ): Promise<TradeResult> {
    const itemList = this.buildPurchaseItems(purchaseItems)
    const data = await this.post('/api/SYT_DRAFT/1.0.0', {
      contractType: 'PURCHASE_ORDER',
      counterpartyName: counterpartyName.replaceAll(' ', ''),
      counterpartyOrigin: 'LOGIN_ID_1688_MATCH',
      draftRole: role,
      purchaseItemList: itemList,
    })
    return {data, markdown: this.formatCreateOrder(data)}
  }

  async signOrder(draftNo: string): Promise<TradeResult> {
    const data = await this.post('/api/SYT_SIGN/1.0.0', {draftNo})
    if (data.success === false) return {data, markdown: this.formatBusinessError(data)}
    return {
      data,
      markdown: [
        '## 采购单签署结果',
        '✅ 采购单签署成功',
        `- 采购单号: ${pickText(data, 'draftNo')}`,
        `- 当前状态: ${formatLabel(CONTRACT_STATUS_LABELS, data.contractCurrentStatus)}`,
      ].join('\n\n'),
    }
  }

  async rejectSign(draftNo: string): Promise<TradeResult> {
    const data = await this.post('/api/SYT_SIGN_REJECT/1.0.0', {draftNo})
    if (data.success === false) return {data, markdown: this.formatBusinessError(data)}
    return {
      data,
      markdown: [
        '## 拒绝签约结果',
        '✅ 拒绝签约成功',
        `- 采购单号: ${pickText(data, 'draftNo')}`,
        `- 合同当前状态: ${formatLabel(SIGN_STATUS_LABELS, data.contractCurrentStatus)}`,
      ].join('\n\n'),
    }
  }

  async confirmReceipt(draftNo: string): Promise<TradeResult> {
    const data = await this.post('/api/SYT_CONFIRM/1.0.0', {draftNo})
    if (data.success === false) return {data, markdown: this.formatBusinessError(data)}
    return {
      data,
      markdown: ['## 确认收货结果', '✅ 确认收货成功', `- 采购单号: ${pickText(data, 'draftNo')}`].join(
        '\n\n',
      ),
    }
  }

  async invalidateOrder(draftNo: string): Promise<TradeResult> {
    const data = await this.post('/api/SYT_INVALID/1.0.0', {draftNo})
    if (data.success === false) {
      const responseMessage = pickText(data, 'responseMessage', '')
      const lines = ['## 采购单失效结果', '❌ 采购单失效失败']
      if (responseMessage) lines.push(`- 错误信息: ${responseMessage}`)
      return {data, markdown: lines.join('\n\n')}
    }

    return {
      data,
      markdown: ['## 采购单失效结果', '✅ 采购单已成功标记为失效'].join('\n\n'),
    }
  }

  async applyRefund(draftNo: string): Promise<TradeResult> {
    const data = await this.post('/api/SYT_REFUND_APPLY/1.0.0', {draftNo})
    if (data.success === false) return {data, markdown: this.formatBusinessError(data)}

    const lines = ['## 退款申请结果', '✅ 退款申请提交成功']
    lines.push(`- 采购单号: ${pickText(data, 'draftNo')}`)
    const refundNo = pickText(data, 'refundNo', '')
    if (refundNo) lines.push(`- 退款申请单号: ${refundNo}`)
    return {data, markdown: lines.join('\n\n')}
  }
  // #endregion

  // #region 请求与入参构造
  private async post(path: string, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    return this.client.post(path, {
      site: SKILLHUB_SITE,
      skillName: TRADE_SKILL_NAME,
      skillVersion: TRADE_SKILL_VERSION,
      ...extra,
    })
  }

  private buildPurchaseItems(purchaseItems: PurchaseItemInput[]): PurchaseItemPayload[] {
    if (!Array.isArray(purchaseItems) || purchaseItems.length === 0) {
      throw new Shop1688ParamError('采购清单不能为空，请通过 --items 传入商品列表')
    }

    let totalAmount = 0
    const itemList: PurchaseItemPayload[] = []

    for (const [index, item] of purchaseItems.entries()) {
      const itemLabel = `第 ${index + 1} 项`
      const productName = String(item.productName ?? '').trim()
      if (!productName) throw new Shop1688ParamError(`${itemLabel}商品名称不能为空`)

      const quantity = Number(item.quantity)
      if (!Number.isInteger(quantity) || quantity < 1) {
        throw new Shop1688ParamError(`${itemLabel}商品数量必须是大于等于 1 的整数`)
      }

      const unitPrice = Number(item.unitPrice)
      if (!Number.isFinite(unitPrice) || unitPrice < 0.001) {
        throw new Shop1688ParamError(`${itemLabel}商品单价必须是大于等于 0.001 的数字`)
      }

      const subtotal = Math.round(quantity * unitPrice * 100) / 100
      totalAmount += subtotal

      const payload: PurchaseItemPayload = {
        class: 'com.alibaba.fin.agent.skill.tools.provider.syt.dto.PurchaseItemDTO',
        productName,
        quantity,
        subtotal: toAmountText(subtotal),
        unitPrice: String(item.unitPrice),
      }
      const productSpec = String(item.productSpec ?? '').trim()
      if (productSpec) payload.productSpec = productSpec
      itemList.push(payload)
    }

    // 总金额低于 0.01 元时上游会拒绝, 提前给出明确提示
    if (totalAmount < 0.01) {
      throw new Shop1688ParamError('采购单总金额不能低于 0.01 元，请调整商品数量或单价')
    }

    return itemList
  }
  // #endregion

  // #region 结果格式化
  private formatAccount(data: Record<string, unknown>): string {
    if (data.success === false) return this.formatBusinessError(data)

    return [
      '## 基本信息',
      `- 账号: ${pickText(data, 'loginId')}`,
      `- 姓名/企业名称: ${pickText(data, 'name')}`,
      '## 账号状态',
      `- 签约状态: ${data.hasSign ? '✅' : '❌'}`,
      `- 认证状态: ${data.hasVerified ? '✅' : '❌'}`,
      `- 绑卡状态: ${data.hasBoundCard ? '✅' : '❌'}`,
    ].join('\n\n')
  }

  private formatContractList(data: Record<string, unknown>): string {
    if (data.success === false) return this.formatBusinessError(data)

    const dataList = Array.isArray(data.dataList) ? data.dataList : []
    const totalCount = pickText(data, 'totalCount', '0')
    const parts = [`## 采购单列表（共 ${totalCount} 条）`]

    if (dataList.length === 0) {
      parts.push('暂无采购单数据。')
      return parts.join('\n\n')
    }

    for (const rawItem of dataList) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue
      const item = rawItem as Record<string, unknown>
      const lines = [
        `### 单号: ${pickText(item, 'draftNo')}`,
        `- 状态: ${formatLabel(CONTRACT_STATUS_LABELS, item.status)}`,
        `- 起草方: ${formatLabel(CONTRACT_ROLE_LABELS, item.drafterRole)}`,
        `- 卖家: ${pickText(item, 'sellerName')}`,
        `- 买家: ${pickText(item, 'buyerName')}`,
      ]
      if (item.amount !== null && item.amount !== undefined) {
        lines.push(`- 金额: ${item.amount} 元`)
      }
      parts.push(lines.join('\n'))
    }

    return parts.join('\n\n')
  }

  private formatContractDetail(data: Record<string, unknown>): string {
    if (data.success === false) return this.formatBusinessError(data)

    const contract =
      data.contract && typeof data.contract === 'object' && !Array.isArray(data.contract)
        ? (data.contract as Record<string, unknown>)
        : null
    if (!contract) return '未找到采购单详情。'

    const lines = [
      '## 采购单详情',
      `- 单号: ${pickText(contract, 'draftNo')}`,
      `- 状态: ${formatLabel(CONTRACT_STATUS_LABELS, contract.status)}`,
      `- 起草方: ${formatLabel(CONTRACT_ROLE_LABELS, contract.drafterRole)} (${formatLabel(SUBJECT_TYPE_LABELS, contract.drafterType)})`,
      `- 买家: ${pickText(contract, 'buyerName')} (${formatLabel(SUBJECT_TYPE_LABELS, contract.buyerType)})`,
      `- 卖家: ${pickText(contract, 'sellerName')} (${formatLabel(SUBJECT_TYPE_LABELS, contract.sellerType)})`,
    ]
    if (contract.amount !== null && contract.amount !== undefined) {
      lines.push(`- 金额: ${contract.amount} 元`)
    }

    return lines.join('\n\n')
  }

  private formatContractSummary(data: Record<string, unknown>): string {
    if (data.success === false) return this.formatBusinessError(data)

    const inner = data.data
    const dataList =
      inner && typeof inner === 'object' && !Array.isArray(inner)
        ? (inner as Record<string, unknown>).dataList
        : undefined
    if (!Array.isArray(dataList) || dataList.length === 0) return '暂无汇总数据。'

    const nameLabels: Record<string, string> = {
      paidAmount: '已支付金额',
      pendingConfirm: '待确认',
      pendingPayAmount: '待支付金额',
      pendingReceiveAmount: '待收款金额',
      receivedAmount: '已收款金额',
    }

    const parts = ['## 采购单汇总信息']
    for (const rawItem of dataList) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue
      const item = rawItem as Record<string, unknown>
      const name = String(item.name ?? '-')
      const label = nameLabels[name] ?? name
      const value = pickText(item, 'value')
      const link = typeof item.link === 'string' ? item.link : ''

      parts.push(
        link
          ? `- ${label}: ${value} [查看详情](${this.appendTracelog(link)})`
          : `- ${label}: ${value}`,
      )
    }

    return parts.join('\n\n')
  }

  private formatCreateOrder(data: Record<string, unknown>): string {
    if (data.success === false) return this.formatBusinessError(data)

    const parts = ['## 创建采购单结果', '- 创建状态: 成功']
    const draftNo = pickText(data, 'draftNo', '')
    if (draftNo) parts.push(`- 采购单号: ${draftNo}`)
    const contractStatus = pickText(data, 'contractCurrentStatus', '')
    if (contractStatus) {
      parts.push(`- 当前状态: ${formatLabel(CONTRACT_STATUS_LABELS, contractStatus)}`)
    }

    return parts.join('\n\n')
  }

  private formatBusinessError(data: Record<string, unknown>): string {
    return `错误代码: ${pickText(data, 'responseCode')}\n错误信息: ${pickText(data, 'responseMessage', '未知错误')}`
  }

  private appendTracelog(url: string): string {
    const separator = url.includes('?') ? '&' : '?'
    return `${url}${separator}tracelog=88sytskill`
  }
  // #endregion
}
