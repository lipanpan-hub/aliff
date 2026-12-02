import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

export type LogLevel = 'debug' | 'error' | 'fatal' | 'info' | 'silent' | 'trace' | 'warn'

// 控制台 transport: pino-pretty
export interface ConsoleTransportConfig {
  isColorized: boolean
  isEnabled: boolean
  level: LogLevel
}

// 报错日志文件: 一般日志文件之外, 额外存一份高级别日志(子集, 一般日志文件仍含全部)
export interface ErrorFileTransportConfig {
  isEnabled: boolean
  level: LogLevel
  retainedFileCount: number
}
// 文件 transport: pino-roll, 按天滚动
export interface FileTransportConfig {
  errorFile: ErrorFileTransportConfig
  frequency: 'daily' | 'hourly'
  isEnabled: boolean
  level: LogLevel
  retainedFileCount: number
}

// 数据库 transport: pino-mongodb
export interface MongodbTransportConfig {
  collection: string
  database: string
  isEnabled: boolean
  level: LogLevel
  uri: string
}

export interface LoggerConfig {
  // child logger 级别白名单: 键是匹配 scope 的正则字符串, 值是该 scope 应用的级别
  // 按键顺序匹配, 命中第一条即生效, 所以具体规则要写在 ".*" 这类宽泛规则前面
  // 未被任何正则命中的 child logger 默认 silent
  childLoggerLevels: Record<string, LogLevel>
  console: ConsoleTransportConfig
  file: FileTransportConfig
  mongodb: MongodbTransportConfig
}

export const LOGGER_CONFIG_FILE_NAME = 'logger.json'
export const LOG_DIR_NAME = 'logs'

const DEFAULT_LOGGER_CONFIG: LoggerConfig = {
  // 示例: {"^sitemap": "debug"} 表示 scope 以 sitemap 开头的 child 用 debug, 其余 silent
  childLoggerLevels: {
    '.*': 'debug',
  },
  console: {isColorized: true, isEnabled: true, level: 'info'},
  file: {
    errorFile: {isEnabled: true, level: 'error', retainedFileCount: 30},
    frequency: 'daily',
    isEnabled: true,
    level: 'debug',
    retainedFileCount: 14,
  },
  mongodb: {
    collection: 'logs',
    database: 'spider',
    isEnabled: false,
    level: 'info',
    uri: 'mongodb://127.0.0.1:27017/',
  },
}

export function loadLoggerConfig(configDir: string): LoggerConfig {
  // 读取 configDir/logger.json, 不存在则落地一份默认配置供用户改开关
  const configFilePath = join(configDir, LOGGER_CONFIG_FILE_NAME)
  if (!existsSync(configFilePath)) {
    mkdirSync(configDir, {recursive: true})
    writeFileSync(configFilePath, `${JSON.stringify(DEFAULT_LOGGER_CONFIG, null, 2)}`, 'utf8')
    return DEFAULT_LOGGER_CONFIG
  }

  let userConfig: Partial<LoggerConfig> = {}
  try {
    userConfig = JSON.parse(readFileSync(configFilePath, 'utf8')) as Partial<LoggerConfig>
  } catch {
    // 配置文件损坏时退回默认配置, 不阻断命令执行
    userConfig = {}
  }

  // 用户配置覆盖默认配置, 对象展开是浅拷贝, file.errorFile 例外, 在下面单独合并
  // childLoggerLevels 不合并: 规则按键顺序"首个命中生效", 合并会让默认规则排到用户规则前面
  return {
    childLoggerLevels: userConfig.childLoggerLevels ?? DEFAULT_LOGGER_CONFIG.childLoggerLevels,
    console: {...DEFAULT_LOGGER_CONFIG.console, ...userConfig.console},
    file: {
      ...DEFAULT_LOGGER_CONFIG.file,
      ...userConfig.file,
      // errorFile 是 file 下的嵌套对象, 浅拷贝会整体覆盖, 需单独合并
      errorFile: {...DEFAULT_LOGGER_CONFIG.file.errorFile, ...userConfig.file?.errorFile},
    },
    mongodb: {...DEFAULT_LOGGER_CONFIG.mongodb, ...userConfig.mongodb},
  }
}
