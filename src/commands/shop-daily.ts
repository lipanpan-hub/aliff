import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class ShopDaily extends Shop1688Command {
  static hiddenAliases = ['shop_daily', 'daily']
  static description = '生成店铺经营日报：动销情况、主营商品矩阵与精选商机洞察'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(ShopDaily)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.shopDaily.fetchShopDaily()
    this.log(result.markdown)
    return result.data
  }
}
