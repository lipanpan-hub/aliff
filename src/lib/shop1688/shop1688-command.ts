// 1688 能力命令基类: 承接 BaseCommand 的授权/日志/JSON 信封能力

import * as inquirer from '@inquirer/prompts'

import {BaseCommand} from '../base-command.js'

import {Shop1688ServiceContainer} from './service-container.js'
import {normalizeItemIds} from './services/publish-service.js'

export abstract class Shop1688Command extends BaseCommand {
  protected createServices(): Shop1688ServiceContainer {
    return new Shop1688ServiceContainer(this.config.configDir)
  }

  // 需要调用 1688 API 的命令统一前置校验, 避免把 "AK 未配置" 包装成服务异常
  protected requireAk(services: Shop1688ServiceContainer): void {
    if (!services.hasAk()) {
      this.error(`AK 未配置，请先运行: ${this.config.bin} config set YOUR_AK`)
    }
  }

  // 交互补全商品 ID: 用户手输逗号分隔列表, 去空并去重后返回
  protected async promptItemIds(): Promise<string[]> {
    this.assertCanPrompt('--item-ids "991122553819"')
    const rawItemIds = await inquirer.input({message: '请输入商品ID(多个用逗号分隔):'})
    const itemIds = normalizeItemIds(rawItemIds.split(',').map((itemId) => itemId.trim()))
    if (itemIds.length === 0) this.error('请至少输入一个商品ID')
    return itemIds
  }
}
