import {Flags} from '@oclif/core'

import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class SupplierSearch extends SkillhubCommand {
  static hiddenAliases = ['ss', 'suppliers']
  static description = '查询 1688 供应商与工厂信息'
  static examples = [
    '<%= config.bin %> <%= command.id %> --query "灯具供应商"',
    '<%= config.bin %> <%= command.id %> --query "常州工厂"',
  ]

  static flags = {
    query: Flags.string({char: 'q', description: '供应商名称或查询关键字；省略时交互输入'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(SupplierSearch)
    const services = this.createServices()
    this.requireAk(services)

    const query =
      flags.query?.trim() ||
      (await this.promptRequiredText('请输入供应商查询关键字:', '--query "灯具供应商"'))

    const result = await services.supplier.searchSuppliers(query)
    this.log(result.markdown)
    return result.data
  }
}
