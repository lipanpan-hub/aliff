// license 载荷契约: 必须与签发端(独立的 lic 工具, 不同代码仓库)严格保持一致,
// 任何一方改动字段顺序/规范化规则都会导致另一方验签失败, 修改前先同步双方。

// 已签发 license 的载荷字段(未签名部分)
export interface LicensePayload {
  // 过期时间, ISO 8601, 省略表示永久有效; 是否过期由校验端在运行时用当前时间判断
  expiresAt?: string
  issuedAt: string
  licenseId: string
  machineCode: string
  product: string
  version: 1
}

// 落盘/传输的完整 license 文件结构
export interface LicenseFile {
  payload: LicensePayload
  signature: string
}

/**
 * 把载荷拼接成签名用的规范字符串(与签发端完全一致, 顺序即契约)。
 */
export function canonicalizeLicensePayload(payload: LicensePayload): string {
  const parts = [payload.version, payload.product, payload.licenseId, payload.machineCode, payload.issuedAt]
  // expiresAt 仅在存在时追加到末尾: 不带过期时间的旧 license 规范串保持不变, 验签不受影响
  if (payload.expiresAt) parts.push(payload.expiresAt)
  return parts.join('|')
}

/**
 * 规范化机器码: 去除所有非字母数字字符并转大写, 与签发端的规则完全一致,
 * 否则会出现"明明是同一台机器却校验不过"的假阴性。
 */
export function normalizeMachineCode(rawMachineCode: string): string {
  return rawMachineCode.toUpperCase().replaceAll(/[^0-9A-Z]/g, '')
}
