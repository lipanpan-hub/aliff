import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class ItemShopData extends SkillhubCommand {
  static hiddenAliases = ['isd']
  static description = '查询店铺维度数据（支付金额、买家数等）'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(ItemShopData)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.item.getShopData()
    this.log(result.markdown)
    return result.data
  }
}
