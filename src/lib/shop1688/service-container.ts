// 1688 能力服务容器: 统一组装客户端与各能力服务

import {Shop1688AkResolver} from './ak-resolver.js'
import {Shop1688HttpClient} from './http-client.js'
import {Shop1688SnapshotStore} from './snapshot-store.js'
import {CheckService} from './services/check-service.js'
import {ConfigureService} from './services/configure-service.js'
import {OpportunitiesService} from './services/opportunities-service.js'
import {ProdDetailService} from './services/prod-detail-service.js'
import {PublishService} from './services/publish-service.js'
import {SearchService} from './services/search-service.js'
import {ShopDailyService} from './services/shop-daily-service.js'
import {ShopsService} from './services/shops-service.js'
import {TrendService} from './services/trend-service.js'

/**
 * 服务容器(组合根 + 门面)。
 *
 * 命令只依赖此容器, 不需要关心 AK 来源、HTTP 客户端和快照目录的装配细节。
 */
export class Shop1688ServiceContainer {
  readonly akResolver: Shop1688AkResolver
  readonly check: CheckService
  readonly configure: ConfigureService
  readonly opportunities: OpportunitiesService
  readonly prodDetail: ProdDetailService
  readonly publish: PublishService
  readonly search: SearchService
  readonly shopDaily: ShopDailyService
  readonly shops: ShopsService
  readonly store: Shop1688SnapshotStore
  readonly trend: TrendService

  constructor(configDir: string) {
    this.akResolver = Shop1688AkResolver.fromConfigDir(configDir)
    this.store = Shop1688SnapshotStore.fromConfigDir(configDir)

    const client = new Shop1688HttpClient({akKeys: this.akResolver.readAkKeys()})
    this.search = new SearchService(client, this.store)
    this.shops = new ShopsService(client)
    this.prodDetail = new ProdDetailService(client, this.store)
    this.publish = new PublishService(client, this.store, this.shops)
    this.opportunities = new OpportunitiesService(client)
    this.trend = new TrendService(client)
    this.shopDaily = new ShopDailyService(
      client,
      this.store,
      this.search,
      this.shops,
      this.opportunities,
      this.trend,
    )
    this.configure = new ConfigureService(this.akResolver)
    this.check = new CheckService(this.akResolver, this.shops, this.store)
  }

  hasAk(): boolean {
    const akKeys = this.akResolver.readAkKeys()
    return Boolean(akKeys?.akId && akKeys.akSecret)
  }
}
