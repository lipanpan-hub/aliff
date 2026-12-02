import {BaseCommand, type CommandResult} from '../../lib/base-command.js'
import {ACTIVATION_GUIDE, LicenseManager} from '../../lib/license/index.js'

// --json 模式下 data 字段的结构
export interface LicenseStatusResult {
  activated: boolean
  // 过期时间, 未设置表示永久有效
  expiresAt?: string
  // 已激活时才有
  issuedAt?: string
  licenseId?: string
  machineCode: string
  // 未激活时说明原因
  reason?: string
}

export default class LicenseStatus extends BaseCommand {
  static aliases = ['lc:status', 'lc:ls']
  static description = '查看本机的授权激活状态与机器码'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<CommandResult> {
    await this.parse(LicenseStatus)
    const licenseManager = LicenseManager.fromConfig(this.config)
    const status = licenseManager.getStatus()

    this.log(`本机机器码: ${status.machineCode}`)

    if (status.activated) {
      this.log('激活状态: 已激活')
      this.log(`licenseId: ${status.payload?.licenseId}`)
      this.log(`激活时间: ${status.payload?.issuedAt}`)
      this.log(`过期时间: ${status.payload?.expiresAt ?? '永久有效'}`)
      return {
        activated: true,
        expiresAt: status.payload?.expiresAt,
        issuedAt: status.payload?.issuedAt,
        licenseId: status.payload?.licenseId,
        machineCode: status.machineCode,
      }
    }

    this.log('激活状态: 未激活')
    this.log(`原因: ${status.reason}`)
    this.log(ACTIVATION_GUIDE)
    return {activated: false, machineCode: status.machineCode, reason: status.reason}
  }
}
