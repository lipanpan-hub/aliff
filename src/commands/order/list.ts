import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {SUPPORTED_CONTRACT_ROLES} from '../../lib/skillhub/constants.js'
import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

export default class OrderList extends SkillhubCommand {
  static hiddenAliases = ['ol', 'orders']
  static description = '查询 88 生意通采购单列表'
  static examples = [
    '<%= config.bin %> <%= command.id %> --role BUYER --page 1 --size 10',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    page: Flags.integer({char: 'p', default: 1, description: '页码'}),
    role: Flags.string({
      char: 'r',
      description: '查询角色：BUYER(买家) / SELLER(卖家)；省略时交互选择',
      options: [...SUPPORTED_CONTRACT_ROLES],
    }),
    size: Flags.integer({char: 's', default: 10, description: '每页条数'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(OrderList)
    const services = this.createServices()
    this.requireAk(services)

    const role = flags.role ?? (await this.promptRole())

    const result = await services.trade.listContracts(role, flags.page, flags.size)
    this.log(result.markdown)
    return result.data
  }

  private async promptRole(): Promise<string> {
    this.assertCanPrompt('--role BUYER')
    return inquirer.select({
      choices: [
        {name: '买家（我作为采购方）', value: 'BUYER'},
        {name: '卖家（我作为供货方）', value: 'SELLER'},
      ],
      message: '请选择查询角色:',
    })
  }
}
