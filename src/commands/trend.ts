import {Flags} from '@oclif/core'

import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class Trend extends Shop1688Command {
  static hiddenAliases = ['tr']
  static description = '查询类目/行业的周期趋势与价格分布'
  static examples = [
    '<%= config.bin %> <%= command.id %> --query "大码女装"',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    query: Flags.string({char: 'q', description: '关键词(类目/品类/品牌，尽量宽泛)；省略时交互输入'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(Trend)
    const services = this.createServices()
    this.requireAk(services)

    const query = (flags.query?.trim()) || (await this.promptRequiredText('请输入关键词(类目/品类/品牌):', '--query "大码女装"'))

    const result = await services.trend.fetchTrend(query)
    this.log(result.markdown)
    return result.data
  }
}
