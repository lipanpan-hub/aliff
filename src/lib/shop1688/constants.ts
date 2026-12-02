// 1688-shopkeeper 能力的公共常量

export const SHOP1688_BASE_URL = 'https://ainext.1688.com'

// 与上游 skill 保持一致的签名版本号
export const SHOP1688_SKILL_VERSION = '1.0.1'

// 1688 SkillHub 网关, 承载 88 生意通 / 选品 / 供应商等独立 skill
export const SKILLS_GATEWAY_BASE_URL = 'https://skills-gateway.1688.com'

// 接口单次提交/返回数量限制
export const SEARCH_LIMIT = 20
export const PUBLISH_LIMIT = 20

// 对外渠道名 -> 1688 API 实际接受的 channel 值
export const CHANNEL_MAP: Record<string, string> = {
  // 英文标准名(CLI 参数直传)
  douyin: 'douyin',
  pinduoduo: 'pinduoduo',
  xiaohongshu: 'xiaohongshu',
  thyny: 'thyny',
  // taobao 在 API 侧叫 thyny
  taobao: 'thyny',
  // 中文别名(shops API 返回的 channel 可能含中文)
  抖音: 'douyin',
  抖店: 'douyin',
  拼多多: 'pinduoduo',
  小红书: 'xiaohongshu',
  淘宝: 'thyny',
}

// 命令 --channel 允许的取值(与上游 CLI 对齐)
export const SUPPORTED_CHANNELS = ['douyin', 'pinduoduo', 'taobao', 'xiaohongshu']

// 仅保留英文渠道名, 用于错误提示
export const SUPPORTED_CHANNEL_NAMES = Object.keys(CHANNEL_MAP).filter(
  (name) => !/[\u4E00-\u9FA5]/.test(name),
)

export function getApiChannel(channel: string): string {
  return CHANNEL_MAP[channel] ?? ''
}
