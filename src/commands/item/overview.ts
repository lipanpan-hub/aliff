import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class ItemOverview extends SkillhubCommand {
  static hiddenAliases = ['iov']
  static description = '查询店铺商品概览统计（商品总数、销售额等）'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(ItemOverview)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.item.getItemOverview()
    this.log(result.markdown)
    return result.data
  }
}
