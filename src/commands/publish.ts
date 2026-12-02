import * as inquirer from '@inquirer/prompts'
import {Flags} from '@oclif/core'

import {Shop1688Command} from '../lib/shop1688/shop1688-command.js'
import type {Shop1688ServiceContainer} from '../lib/shop1688/service-container.js'
import {normalizeItemIds} from '../lib/shop1688/services/publish-service.js'

// 商品来源的交互选择: 复用最近一次选品快照或手动输入商品 ID
type ProductSourceChoice = {dataId: string; kind: 'snapshot'} | {kind: 'manual'}

interface ProductSourceSelection {
  dataId: string
  itemIds: string[]
}

export default class Publish extends Shop1688Command {
  static hiddenAliases = ['pub', 'push']
  static description = '把选品商品铺货到指定的下游店铺'
  static examples = [
    '<%= config.bin %> <%= command.id %> --shop-code 123456 --data-id 20260101_120000_000 --dry-run',
    '<%= config.bin %> <%= command.id %> --shop-code 123456 --item-ids "991122553819"',
    '<%= config.bin %> <%= command.id %>',
  ]

  static flags = {
    'data-id': Flags.string({description: '选品结果的 data_id(从 search 获取)；省略时交互选择商品来源'}),
    'dry-run': Flags.boolean({description: '仅做预检查，不执行实际铺货'}),
    'item-ids': Flags.string({description: '商品ID列表，逗号分隔；省略时交互选择商品来源'}),
    'shop-code': Flags.string({description: '目标店铺代码；省略时交互选择'}),
  }

  public async run(): Promise<object> {
    const {flags} = await this.parse(Publish)
    const dataId = flags['data-id']

    if (flags['item-ids'] && dataId) this.error('--item-ids 与 --data-id 只能二选一')

    const services = this.createServices()
    this.requireAk(services)

    const shopCode = (flags['shop-code']?.trim()) || (await this.promptShopCode(services))

    // #region 解析来源商品
    let itemIds: string[]
    let sourceDataId = dataId ?? ''
    if (dataId) {
      const products = services.publish.loadProductsByDataId(dataId)
      if (!products) {
        this.error(`未找到 data_id=\`${dataId}\` 对应的选品结果，请重新搜索后获取新的 data_id`)
      }

      itemIds = products
    } else if (flags['item-ids']) {
      itemIds = flags['item-ids'].split(',')
    } else {
      const selection = await this.promptProductSource(services)
      itemIds = selection.itemIds
      sourceDataId = selection.dataId
    }

    itemIds = normalizeItemIds(itemIds.map((itemId) => itemId.trim()))
    if (itemIds.length === 0) this.error('没有可用的商品ID，请检查 --item-ids 或 --data-id')
    // #endregion

    const result = await services.publish.publishWithCheck(itemIds, shopCode, flags['dry-run'])

    // #region 正式铺货时保留排查快照
    if (!flags['dry-run']) {
      try {
        services.publish.saveRunSnapshot(result, shopCode, sourceDataId)
      } catch {
        // 快照写入失败不影响铺货主流程
      }
    }
    // #endregion

    this.log(result.markdown)
    return result.data
  }

  // 交互补全目标店铺: 从已绑定的下游店铺中选择
  private async promptShopCode(services: Shop1688ServiceContainer): Promise<string> {
    this.assertCanPrompt('--shop-code <店铺代码>')

    const shops = await services.shops.listBoundShops()
    if (shops.length === 0) this.error('暂无已绑定的下游店铺，请先在1688 AI版APP中绑定店铺')

    return inquirer.select({
      choices: shops.map((shop) => ({
        name: `${shop.name}（${shop.channel || '未知渠道'}）${shop.isAuthorized ? '' : ' [授权过期]'} 代码: ${shop.code}`,
        value: shop.code,
      })),
      message: '请选择目标店铺:',
    })
  }

  // 交互补全商品来源: 可选最近一次选品快照, 也可手动输入商品 ID
  private async promptProductSource(services: Shop1688ServiceContainer): Promise<ProductSourceSelection> {
    this.assertCanPrompt('--item-ids "991122553819" 或 --data-id <data_id>')

    const snapshots = services.store.listRecentSearchSnapshots()
    const choices: {name: string; value: ProductSourceChoice}[] = snapshots.map((snapshot) => ({
      name: `最近选品: ${snapshot.query || '(未命名)'} · ${snapshot.productCount} 个商品 · ${snapshot.dataId}`,
      value: {dataId: snapshot.dataId, kind: 'snapshot'},
    }))
    choices.push({name: '手动输入商品ID', value: {kind: 'manual'}})

    const selected = await inquirer.select({choices, message: '请选择要铺货的商品来源:'})
    if (selected.kind === 'manual') {
      return {dataId: '', itemIds: await this.promptItemIds()}
    }

    const products = services.publish.loadProductsByDataId(selected.dataId)
    if (!products) {
      this.error(`未找到 data_id=\`${selected.dataId}\` 对应的选品结果，请重新搜索后获取新的 data_id`)
    }

    return {dataId: selected.dataId, itemIds: products}
  }
}
