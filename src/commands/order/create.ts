import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {SUPPORTED_CONTRACT_ROLES} from '../../lib/skillhub/constants.js'
import type {PurchaseItemInput} from '../../lib/skillhub/trade-service.js'
import {SkillhubCommand} from '../../lib/skillhub/skillhub-command.js'

const ITEMS_HINT =
  '--items \'[{"productName":"商品","quantity":10,"unitPrice":"1.00"}]\''

export default class OrderCreate extends SkillhubCommand {
  static hiddenAliases = ['oc']
  static description = '创建 88 生意通采购单'
  static examples = [
    `<%= config.bin %> <%= command.id %> --role BUYER --counterparty "对方登录名" ${ITEMS_HINT}`,
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    counterparty: Flags.string({description: '对方 1688 会员登录名；省略时交互输入'}),
    items: Flags.string({description: `采购清单 JSON；省略时交互输入。示例: ${ITEMS_HINT}`}),
    role: Flags.string({
      char: 'r',
      description: '起草方角色：BUYER(买家) / SELLER(卖家)；省略时交互选择',
      options: [...SUPPORTED_CONTRACT_ROLES],
    }),
    yes: Flags.boolean({char: 'y', default: false, description: '跳过二次确认直接执行'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(OrderCreate)
    const services = this.createServices()
    this.requireAk(services)

    const role = flags.role ?? (await this.promptRole())
    const counterparty =
      flags.counterparty?.trim() || (await this.promptRequiredText('请输入对方 1688 会员登录名:', '--counterparty "对方登录名"'))
    const purchaseItems = this.parseItems(
      flags.items?.trim() || (await this.promptRequiredText('请输入采购清单 JSON:', ITEMS_HINT)),
    )

    await this.confirmWrite(
      `创建采购单（对方 ${counterparty}，共 ${purchaseItems.length} 项商品）`,
      flags.yes,
    )

    const result = await services.trade.createOrder(role, counterparty, purchaseItems)
    this.log(result.markdown)
    return result.data
  }

  private async promptRole(): Promise<string> {
    this.assertCanPrompt('--role BUYER')
    return inquirer.select({
      choices: [
        {name: '买家（我方采购）', value: 'BUYER'},
        {name: '卖家（我方供货）', value: 'SELLER'},
      ],
      message: '请选择起草方角色:',
    })
  }

  // 解析并校验采购清单 JSON, 结构校验交给服务层
  private parseItems(rawItems: string): PurchaseItemInput[] {
    let parsed: unknown
    try {
      parsed = JSON.parse(rawItems)
    } catch {
      this.error(`--items 不是合法的 JSON，请检查格式。示例: ${ITEMS_HINT}`)
    }

    if (!Array.isArray(parsed)) this.error('--items 必须是 JSON 数组')
    return parsed as PurchaseItemInput[]
  }
}
