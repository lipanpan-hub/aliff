import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class Check extends Shop1688Command {
  static hiddenAliases = ['ck']
  static description = '检查1688 AK、店铺绑定与数据目录是否就绪'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(Check)
    const services = this.createServices()

    const result = await services.check.checkStatus()
    this.log(result.markdown)
    return result.data
  }
}
