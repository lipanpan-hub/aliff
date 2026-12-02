import {Flags} from '@oclif/core'

import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'

export default class ProdDetail extends Shop1688Command {
  static hiddenAliases = ['prod_detail', 'detail', 'pd']
  static description = '查询1688商品详情，支持按 data-id 回读已保存的快照'
  static examples = [
    '<%= config.bin %> <%= command.id %> --item-ids "991122553819,894138137003"',
    '<%= config.bin %> <%= command.id %> --data-id 20260101_120000_000',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    'data-id': Flags.string({description: '已保存商品详情的 data_id'}),
    'item-ids': Flags.string({description: '商品ID列表，逗号分隔；省略时交互输入'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(ProdDetail)
    const services = this.createServices()

    const itemIds = (flags['item-ids'] ?? '')
      .split(',')
      .map((itemId) => itemId.trim())
      .filter(Boolean)

    // 带 --data-id 时只读本地快照, 不依赖 AK
    if (flags['data-id']) {
      const result = services.prodDetail.loadResult(flags['data-id'], itemIds)
      this.log(result.markdown)
      return result.data
    }

    this.requireAk(services)
    const resolvedItemIds = (itemIds.length > 0) ? itemIds : (await this.promptItemIds())

    const result = await services.prodDetail.fetchAndSave(resolvedItemIds)
    this.log(result.markdown)
    return result.data
  }
}
