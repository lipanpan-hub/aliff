import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class Shops extends Shop1688Command {
  static hiddenAliases = ['shop']
  static description = '查询已绑定的下游店铺(抖店/拼多多/小红书/淘宝)'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(Shops)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.shops.checkShopStatus()
    this.log(result.markdown)
    return result.data
  }
}
