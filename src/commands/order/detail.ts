import {Flags} from '@oclif/core'

import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class OrderDetail extends SkillhubCommand {
  static hiddenAliases = ['od']
  static description = '查询 88 生意通采购单详情'
  static examples = [
    '<%= config.bin %> <%= command.id %> --draft-no 88SYT20260324419012',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    'draft-no': Flags.string({description: '采购单号（88SYT 开头）；省略时交互输入'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(OrderDetail)
    const services = this.createServices()
    this.requireAk(services)

    const draftNo = flags['draft-no']?.trim() || (await this.promptDraftNo())

    const result = await services.trade.getContractDetail(draftNo)
    this.log(result.markdown)
    return result.data
  }
}
