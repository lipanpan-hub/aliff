import {Flags} from '@oclif/core'

import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class OrderInvalidate extends SkillhubCommand {
  static hiddenAliases = ['oiv']
  static description = '将 88 生意通采购单标记为失效'
  static examples = ['<%= config.bin %> <%= command.id %> --draft-no 88SYT20260324419012']

  static flags = {
    'draft-no': Flags.string({description: '采购单号；省略时交互输入'}),
    yes: Flags.boolean({char: 'y', default: false, description: '跳过二次确认直接执行'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(OrderInvalidate)
    const services = this.createServices()
    this.requireAk(services)

    const draftNo = flags['draft-no']?.trim() || (await this.promptDraftNo())
    await this.confirmWrite(`将采购单 ${draftNo} 标记为失效`, flags.yes)

    const result = await services.trade.invalidateOrder(draftNo)
    this.log(result.markdown)
    return result.data
  }
}
