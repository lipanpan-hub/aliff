/**
 * license 提示文案的唯一定义源。
 *
 * 校验失败的 reason 会被 init hook、BaseCommand、api client 三处拦截点共同抛给用户,
 * 同时也会出现在 status 命令的输出里; 集中在这里保证措辞一致, 改文案只改一处。
 */

/** 激活操作指引, 未激活拦截提示与 status 命令共用 */
export const ACTIVATION_GUIDE = '请联系卖家购买并获取 license 文件, 然后运行: aff license activate <license 文件路径>'

/** 无动态参数的校验失败原因 */
export const LICENSE_REASONS = {
  fileCorrupted: 'license 文件损坏或格式不正确',
  machineMismatch: 'license 绑定的机器码与本机不一致',
  notActivated: '尚未激活',
  productMismatch: 'license 产品标识不匹配',
  signatureInvalid: 'license 签名校验不通过, 文件无效或已被篡改',
} as const

/** 激活命令的结果提示 */
export const ACTIVATE_MESSAGES = {
  failed: '激活失败',
  success: '激活成功',
} as const

/** 带过期时间的失败原因 */
export function expiredReason(expiresAt: string): string {
  return `license 已于 ${expiresAt} 过期`
}

/** 未激活拦截提示(多行), 由 LicenseNotActivatedError 使用 */
export function buildNotActivatedNotice(machineCode: string, reason?: string): string {
  const lines = ['未激活授权, 无法执行该命令', `本机机器码: ${machineCode}`, ACTIVATION_GUIDE]
  // 没有具体原因时省略括号行, 避免输出空括号
  if (reason) lines.push(`(${reason})`)
  return lines.join('\n')
}
