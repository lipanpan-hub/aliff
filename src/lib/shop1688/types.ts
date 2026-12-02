// 1688 能力的共享类型与通用判定函数

export interface AkKeys {
  akId: string
  akSecret: string
}

export interface Shop1688Product {
  id: string
  image: string
  price: string
  stats?: Record<string, unknown>
  title: string
  url: string
}

export interface Shop1688Shop {
  channel: string
  code: string
  isAuthorized: boolean
  name: string
}

export interface Shop1688PublishResult {
  errorCode: string
  errorMessage: string
  submittedCount: number
  success: boolean
}

// JSON 对象判定, 用于安全遍历接口返回的未知结构
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// 与原实现一致: None / 空串 / 空数组 / 空对象都视为空
export function isNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  if (Array.isArray(value)) return value.length > 0
  if (isRecord(value)) return Object.keys(value).length > 0
  return true
}

// 按候选键顺序取第一个非空值
export function pickNonEmpty(data: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (key in data && isNonEmptyValue(data[key])) return data[key]
  }

  return null
}
