import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class OrderAccount extends SkillhubCommand {
  static hiddenAliases = ['oa']
  static description = '查询 88 生意通账号状态（主账号/签约/实名/绑卡）'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(OrderAccount)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.trade.queryAccount()
    this.log(result.markdown)
    return result.data
  }
}
