import {Flags} from '@oclif/core'

import {SUPPORTED_CHANNELS} from '../lib/shop1688/constants.js'
import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class Search extends Shop1688Command {
  static hiddenAliases = ['s', 'find']
  static description = '在1688搜索商品，保存选品快照并返回商品列表,这个接口是标题字面分词匹配，不是语义搜索.长句/多概念会被拆词，命中任意一个词就算,未做相关性排序'
  static examples = [
    '<%= config.bin %> <%= command.id %> --query "录音卡" --channel douyin',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    channel: Flags.string({
      char: 'c',
      description: '下游渠道(可选，未识别渠道意图时留空)',
      options: [...SUPPORTED_CHANNELS],
    }),
    query: Flags.string({char: 'q', description: '搜索关键词(自然语言描述)；省略时交互输入'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(Search)
    const services = this.createServices()
    this.requireAk(services)

    const query = (flags.query?.trim()) || (await this.promptRequiredText('请输入搜索关键词:', '--query "露营椅"'))

    const result = await services.search.searchAndSave(query, flags.channel ?? '')
    this.log(result.markdown)
    return result.data
  }
}
