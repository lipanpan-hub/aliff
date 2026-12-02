// 商品五维评分与分层: 与上游 1688-item-selection 的评分规则保持一致

const CLASS_STRATEGIES: Record<string, string> = {
  'S级': '加大投入，抢占流量，优化详情页，参与营销活动',
  'A级': '针对性优化短板，适度增加预算，测试潜力',
  'B级': '维持现状，定期检查，作为辅助商品',
  'C级': '停止广告，诊断问题，考虑优化或下架',
}

export interface ItemScores {
  health_score: number
  potential_score: number
  roi_score: number
  sales_score: number
  total_score: number
  traffic_score: number
}

export interface ItemClassification {
  level: string
  name: string
  strategy: string
}

export interface ScoredProduct {
  classification: ItemClassification
  item_id: unknown
  key_metrics: Record<string, number>
  rank: number
  scores: ItemScores
  title: string
}

export interface ItemScoreResult {
  products: ScoredProduct[]
  returned_count: number
  summary: Record<string, number>
  total_scored: number
}

// 取数值字段, 缺失或非法时回落到默认值
function readNumber(source: Record<string, unknown>, key: string, fallback = 0): number {
  const value = Number(source[key])
  return Number.isFinite(value) ? value : fallback
}

// 分母保护: 0 或非法值按 1 处理, 与上游评分实现一致
function safeDivisor(value: number): number {
  return value === 0 || !Number.isFinite(value) ? 1 : value
}

function clampScore(score: number): number {
  return Math.min(score, 100)
}

export class ItemScorer {
  score(items: Record<string, unknown>[], shopTotalInput: unknown, topN: number): ItemScoreResult {
    const shopTotal = this.normalizeShopTotal(shopTotalInput)
    const scored = items.map((item) => {
      const scores = this.calculateTotalScore(item, shopTotal)
      return {
        classification: this.classify(scores.total_score),
        item_id: item.item_id,
        raw_data: {
          ad_cost_1d: readNumber(item, 'ad_cost_1d'),
          imps_cnt_1d: readNumber(item, 'imps_cnt_1d'),
          ipv_uv_1d: readNumber(item, 'ipv_uv_1d'),
          itm_stock: readNumber(item, 'itm_stock'),
          pay_ord_amt_1d: readNumber(item, 'pay_ord_amt_1d'),
          pay_ord_byr_cnt_1d: readNumber(item, 'pay_ord_byr_cnt_1d'),
        },
        scores,
        title: typeof item.title === 'string' && item.title ? item.title : '未知商品',
      }
    })

    scored.sort((left, right) => right.scores.total_score - left.scores.total_score)

    const actualTopN = Math.min(topN, scored.length)
    const products: ScoredProduct[] = scored.slice(0, actualTopN).map((product, index) => ({
      classification: product.classification,
      item_id: product.item_id,
      key_metrics: {
        ad_cost_1d: product.raw_data.ad_cost_1d,
        ipv_uv_1d: product.raw_data.ipv_uv_1d,
        pay_ord_amt_1d: product.raw_data.pay_ord_amt_1d,
        pay_ord_byr_cnt_1d: product.raw_data.pay_ord_byr_cnt_1d,
      },
      rank: index + 1,
      scores: product.scores,
      title: product.title,
    }))

    return {
      products,
      returned_count: actualTopN,
      summary: {
        'A级': scored.filter((product) => product.classification.level === 'A级').length,
        'B级': scored.filter((product) => product.classification.level === 'B级').length,
        'C级': scored.filter((product) => product.classification.level === 'C级').length,
        'S级': scored.filter((product) => product.classification.level === 'S级').length,
      },
      total_scored: scored.length,
    }
  }

  // 店铺数据可能被包在 data 字段里, 也可能是数组(取首项)
  private normalizeShopTotal(shopTotalInput: unknown): Record<string, unknown> {
    let current = shopTotalInput
    if (Array.isArray(current)) current = current[0]
    if (!current || typeof current !== 'object') return {}

    const shopTotal = current as Record<string, unknown>
    const inner = shopTotal.data
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return inner as Record<string, unknown>
    }

    return shopTotal
  }

  private calculateTotalScore(
    item: Record<string, unknown>,
    shopTotal: Record<string, unknown>,
  ): ItemScores {
    const sales_score = this.calculateSalesScore(item, shopTotal)
    const traffic_score = this.calculateTrafficScore(item)
    const potential_score = this.calculatePotentialScore(item)
    const roi_score = this.calculateRoiScore(item)
    const health_score = this.calculateHealthScore(item)

    // 权重: 销售 30% + 流量 25% + 潜力 20% + ROI 15% + 健康 10%
    const total_score =
      (sales_score * 0.3) +
      (traffic_score * 0.25) +
      (potential_score * 0.2) +
      (roi_score * 0.15) +
      (health_score * 0.1)

    return {
      health_score,
      potential_score,
      roi_score,
      sales_score,
      total_score: Math.round(total_score * 100) / 100,
      traffic_score,
    }
  }

  private calculateSalesScore(item: Record<string, unknown>, shopTotal: Record<string, unknown>): number {
    let score = 0

    // #region 支付金额贡献
    const itemAmount = readNumber(item, 'pay_ord_amt_1d')
    const shopAmount = safeDivisor(readNumber(shopTotal, 'pay_ord_amt_1d_001', 1))
    const amountRatio = itemAmount / shopAmount
    score += this.ratioScore(amountRatio, 0.02, 0.05, 0.1) * 0.6
    // #endregion

    // #region 支付买家数贡献
    const itemBuyers = readNumber(item, 'pay_ord_byr_cnt_1d')
    const shopBuyers = safeDivisor(readNumber(shopTotal, 'pay_ord_byr_cnt_1d_001', 1))
    const buyerRatio = itemBuyers / shopBuyers
    score += this.ratioScore(buyerRatio, 0.02, 0.05, 0.1) * 0.3
    // #endregion

    // 新买家金额占比
    const newBuyerAmount = readNumber(item, 'pay_ord_amt_1d_931')
    const newRatio = itemAmount > 0 ? newBuyerAmount / itemAmount : 0
    score += clampScore(newRatio * 200) * 0.1

    return Math.round(score * 100) / 100
  }

  // 按 2% / 5% / 10% 三档折算得分, 未达 2% 时按比例线性给分
  private ratioScore(ratio: number, low: number, middle: number, high: number): number {
    if (ratio >= high) return 100
    if (ratio >= middle) return 80
    if (ratio >= low) return 60
    return Math.min(ratio * 3000, 60)
  }

  private calculateTrafficScore(item: Record<string, unknown>): number {
    let score = 0

    const buyers = readNumber(item, 'pay_ord_byr_cnt_1d')
    const uv = safeDivisor(readNumber(item, 'ipv_uv_1d', 1))
    const conversionRate = buyers / uv
    if (conversionRate >= 0.05) score += 100 * 0.6
    else if (conversionRate >= 0.03) score += 80 * 0.6
    else if (conversionRate >= 0.01) score += 60 * 0.6
    else score += Math.min(conversionRate * 2000, 60) * 0.6

    const ipv = readNumber(item, 'ipv_1d')
    const impressions = safeDivisor(readNumber(item, 'imps_cnt_1d', 1))
    score += clampScore((ipv / impressions) * 200) * 0.2

    const cartUv = readNumber(item, 'cart_uv_1d')
    score += clampScore((cartUv / uv) * 500) * 0.2

    return Math.round(score * 100) / 100
  }

  private calculatePotentialScore(item: Record<string, unknown>): number {
    let score = 0
    if (readNumber(item, 'is_hqp') === 1) score += 30
    if (readNumber(item, 'is_pwp') === 1) score += 20
    if (readNumber(item, 'is_sjp') === 1) score += 15
    if (readNumber(item, 'is_zdzb') === 1) score += 10

    const growthLevel = String(item.gyp_growth_level ?? '').toLowerCase()
    if (growthLevel.includes('高') || growthLevel.includes('high')) score += 20
    else if (growthLevel.includes('中') || growthLevel.includes('medium')) score += 10

    if (readNumber(item, 'is_yx') === 1) score += 5

    return Math.round(clampScore(score) * 100) / 100
  }

  private calculateRoiScore(item: Record<string, unknown>): number {
    const adCost = readNumber(item, 'ad_cost_1d')
    const payAmount = readNumber(item, 'pay_ord_amt_1d')
    if (adCost === 0) return payAmount > 0 ? 100 : 50

    const roi = payAmount / adCost
    if (roi >= 5) return 100
    if (roi >= 3) return 80
    if (roi >= 1) return 60
    return 30
  }

  private calculateHealthScore(item: Record<string, unknown>): number {
    let score = 0
    if (readNumber(item, 'is_no_reason_to_return_7d') === 1) score += 10
    if (readNumber(item, 'is_48hour_send') === 1) score += 10
    if (readNumber(item, 'is_15day_free_refund') === 1) score += 5

    const stock = readNumber(item, 'itm_stock')
    if (stock > 100) score += 10
    else if (stock >= 50) score += 5

    const refundAmount = readNumber(item, 'suc_rfd_amt_1d')
    const payAmount = safeDivisor(readNumber(item, 'pay_ord_amt_1d', 1))
    const refundRate = refundAmount / payAmount
    if (refundRate < 0.05) score += 10
    else if (refundRate < 0.1) score += 5

    return Math.round(clampScore(score) * 100) / 100
  }

  private classify(totalScore: number): ItemClassification {
    // #region 按总分分层
    if (totalScore >= 80) return {level: 'S级', name: '重点推广品', strategy: CLASS_STRATEGIES['S级']}
    if (totalScore >= 60) return {level: 'A级', name: '潜力培育品', strategy: CLASS_STRATEGIES['A级']}
    if (totalScore >= 40) return {level: 'B级', name: '维持运营品', strategy: CLASS_STRATEGIES['B级']}
    return {level: 'C级', name: '优化调整品', strategy: CLASS_STRATEGIES['C级']}
    // #endregion
  }
}
