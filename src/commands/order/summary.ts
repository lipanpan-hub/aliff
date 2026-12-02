import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class OrderSummary extends SkillhubCommand {
  static hiddenAliases = ['os']
  static description = '查询 88 生意通采购单汇总信息'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(OrderSummary)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.trade.getContractSummary()
    this.log(result.markdown)
    return result.data
  }
}
