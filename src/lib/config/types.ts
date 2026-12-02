// 配置文件类型定义

import type {ConfigFile, NamedProfile} from './config-manager.js'

// 单个配置档案: 在通用 NamedProfile 之上扩展本项目的工作参数(工作目录、第三方 AK)
export interface Profile extends NamedProfile {
  documentsPath?: string
  // 1688-shopkeeper 的 AK; 环境变量 ALI_1688_AK 优先级更高
  shop1688Ak?: string
}

// 顶层配置: 通用多档案结构在本项目档案上的特化
export type Config = ConfigFile<Profile>
