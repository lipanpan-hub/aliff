import {Flags} from '@oclif/core'

import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class ItemSearch extends SkillhubCommand {
  static hiddenAliases = ['isr']
  static description = '按关键词搜索店铺商品'
  static examples = ['<%= config.bin %> <%= command.id %> --keyword "露营椅"', '<%= config.bin %> <%= command.id %>']

  static flags = {
    keyword: Flags.string({char: 'k', description: '搜索关键词；省略时交互输入'}),
    page: Flags.integer({default: 1, description: '页码'}),
    'page-size': Flags.integer({default: 10, description: '每页数量'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(ItemSearch)
    const services = this.createServices()
    this.requireAk(services)

    const keyword =
      flags.keyword?.trim() || (await this.promptRequiredText('请输入搜索关键词:', '--keyword "露营椅"'))

    const result = await services.item.searchOfferByKeyword(keyword, flags.page, flags['page-size'])
    this.log(result.markdown)
    return result.data
  }
}
