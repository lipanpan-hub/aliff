import {Args} from '@oclif/core'

import {Shop1688Command} from '../../lib/shop1688/shop1688-command.js'

export default class ConfigSet extends Shop1688Command {
  static aliases = ['cf:set']

  static args = {
    ak: Args.string({description: '明文 AK；省略时只查看当前配置状态'}),
  }

  static description = '配置或查看1688 AK(写入当前激活的 aliff 配置档案)'
  static examples = [
    '<%= config.bin %> <%= command.id %> YOUR_AK',
    '<%= config.bin %> <%= command.id %>',
  ]

  public async run(): Promise<object> {
    const {args} = await this.parse(ConfigSet)
    const services = this.createServices()

    const result = args.ak ? services.configure.save(args.ak) : services.configure.status()
    this.log(result.markdown)
    return result.data
  }
}
