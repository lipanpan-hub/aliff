import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class Opportunities extends Shop1688Command {
  static hiddenAliases = ['opp', 'hot']
  static description = '查看1688即时商机热榜'
  static examples = ['<%= config.bin %> <%= command.id %>']

  public async run(): Promise<object> {
    await this.parse(Opportunities)
    const services = this.createServices()
    this.requireAk(services)

    const result = await services.opportunities.fetchOpportunities()
    this.log(result.markdown)
    return {platforms: Object.keys(result.data), raw: result.data}
  }
}
