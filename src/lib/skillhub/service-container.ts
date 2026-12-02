// SkillHub 服务容器: 组装 88 生意通 / 选品 / 供应商三个 skill 客户端

import {Shop1688AkResolver} from '../shop1688/ak-resolver.js'
import {SKILLS_GATEWAY_BASE_URL} from '../shop1688/constants.js'
import {Shop1688HttpClient} from '../shop1688/http-client.js'

import {
  ITEM_SELECT_SKILL_VERSION,
  SOURCE_SUPPLIERS_SKILL_VERSION,
  TRADE_SKILL_VERSION,
} from './constants.js'
import {ItemService} from './item-service.js'
import {SupplierService} from './supplier-service.js'
import {TradeService} from './trade-service.js'

/**
 * 服务容器(组合根 + 门面)。
 *
 * 三个 skill 共用同一 AK, 但签名版本与响应字段不同, 因此各自持有客户端。
 */
export class SkillhubServiceContainer {
  readonly item: ItemService
  readonly supplier: SupplierService
  readonly trade: TradeService

  private readonly akResolver: Shop1688AkResolver

  constructor(configDir: string) {
    this.akResolver = Shop1688AkResolver.fromConfigDir(configDir)
    const akKeys = this.akResolver.readAkKeys()

    this.trade = new TradeService(
      new Shop1688HttpClient({
        akKeys,
        baseUrl: SKILLS_GATEWAY_BASE_URL,
        payloadKey: 'data',
        skillVersion: TRADE_SKILL_VERSION,
      }),
    )
    this.item = new ItemService(
      new Shop1688HttpClient({
        akKeys,
        baseUrl: SKILLS_GATEWAY_BASE_URL,
        payloadKey: 'data',
        skillVersion: ITEM_SELECT_SKILL_VERSION,
      }),
    )
    this.supplier = new SupplierService(
      new Shop1688HttpClient({
        akKeys,
        baseUrl: SKILLS_GATEWAY_BASE_URL,
        payloadKey: '',
        skillVersion: SOURCE_SUPPLIERS_SKILL_VERSION,
      }),
    )
  }

  hasAk(): boolean {
    const akKeys = this.akResolver.readAkKeys()
    return Boolean(akKeys?.akId && akKeys.akSecret)
  }
}
