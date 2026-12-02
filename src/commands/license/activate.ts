import {Args} from '@oclif/core'

import {BaseCommand, type CommandResult} from '../../lib/base-command.js'
import {LicenseManager} from '../../lib/license/index.js'

// --json 模式下 data 字段的结构
export interface LicenseActivateResult {
  // 激活凭证在本机的落盘路径
  licensePath: string
  message: string
}

export default class LicenseActivate extends BaseCommand {
  static aliases = ['lc:activate', 'lc:act']
  static args = {
    file: Args.string({description: '卖家发来的 license 文件路径', required: true}),
  }
  static description = '用卖家发来的 license 文件激活本机授权'
  static examples = ['<%= config.bin %> <%= command.id %> ./xnews.lic']

  public async run(): Promise<CommandResult> {
    const {args} = await this.parse(LicenseActivate)
    const licenseManager = LicenseManager.fromConfig(this.config)
    const result = licenseManager.activate(args.file)

    if (!result.ok) {
      this.error(result.message)
    }

    this.log(result.message)
    return {licensePath: licenseManager.getLicensePath(), message: result.message}
  }
}
