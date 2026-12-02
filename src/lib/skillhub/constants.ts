// 1688 SkillHub 各独立 skill 的公共常量

export const SKILLHUB_SITE = '1688'

// 88 生意通(采购单交易)
export const TRADE_SKILL_NAME = '88syt-skill'
export const TRADE_SKILL_VERSION = '0.1.0'

// 商家重点品圈选
export const ITEM_SELECT_SKILL_VERSION = '1.0.0'

// 1688 找供应商
export const SOURCE_SUPPLIERS_SKILL_VERSION = '1.0.0'

// 采购单状态码 -> 中文
export const CONTRACT_STATUS_LABELS: Record<string, string> = {
  CANCELLED: '已取消',
  COMPLETED: '已完成',
  DATA_SUPPLYING: '起草中',
  DRAFT: '起草中',
  INVALID: '已失效',
  PAID: '已支付',
  PAYING: '待支付',
  SHIPPED: '已发货',
  SIGNING: '确认中',
  SIGN_REJECT: '已拒绝',
}

// 合同签署状态码 -> 中文(拒绝签约接口返回的是签署子状态)
export const SIGN_STATUS_LABELS: Record<string, string> = {
  AUTHING: '核身中',
  SIGN_EXPIRED: '签署过期',
  SIGN_FAIL: '签署失败',
  SIGN_INIT: '签署初始化',
  SIGNING: '签署中',
  SIGN_SUCCESS: '签署成功',
}

// 采购单角色 -> 中文
export const CONTRACT_ROLE_LABELS: Record<string, string> = {
  BUYER: '买家',
  SELLER: '卖家',
}

// 主体类型 -> 中文
export const SUBJECT_TYPE_LABELS: Record<string, string> = {
  COMPANY: '企业',
  PERSONAL: '个人',
}

export const SUPPORTED_CONTRACT_ROLES = ['BUYER', 'SELLER']

// 商品评分查询策略
export const SUPPORTED_ITEM_STRATEGIES = ['comprehensive', 'sales', 'all']
