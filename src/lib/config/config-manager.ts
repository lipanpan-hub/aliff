import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {parse, stringify} from 'yaml'

// 档案基础约束: 任意档案至少要有唯一 name, 用于检索与激活; 其余字段由具体项目自行扩展
export interface NamedProfile {
  name: string
}

// 顶层配置结构: 多档案 + 当前激活档案名(对档案内部字段不作任何假设)
export interface ConfigFile<TProfile extends NamedProfile> {
  current: string
  profiles: TProfile[]
}

/**
 * 解析并校验配置文本: 语法必须合法, 且顶层 profiles 必须是带 name 的档案列表。
 * 校验不通过直接抛错(消息只含原因), 由调用方决定如何呈现, 避免坏配置被后续读写静默吞掉或覆盖。
 *
 * @param text - 配置文件的 YAML 原文
 * @returns 解析后的配置对象; 文本为空(解析结果为 null)时返回 `null`
 */
export function parseConfigText(text: string): ConfigFile<NamedProfile> | null {
  const parsed = parse(text) as ConfigFile<NamedProfile> | null
  if (parsed === null || parsed === undefined) return null

  const {profiles} = parsed
  const isValidProfileList =
    Array.isArray(profiles) && profiles.every((profile) => typeof profile?.name === 'string')
  if (!isValidProfileList) {
    throw new Error('顶层必须包含 profiles 列表, 且每个档案都要有字符串类型的 name')
  }

  return parsed
}

/**
 * 通用配置管理器(门面 Facade + 模板方法 Template Method)。
 *
 * 对上层屏蔽 YAML 文件读写与多档案编排细节, 且对档案内部字段零假设(通过泛型 TProfile 承载),
 * 因此可跨项目直接复用。它统一暴露两组能力:
 * - 核心读写: readConfig / writeConfig
 * - 档案管理: getCurrentProfile / upsertProfile / switchProfile
 *
 * 唯一与项目相关的"默认档案"由抽象方法 createDefaultProfile 延迟到子类实现(模板方法模式)。
 */
export abstract class ConfigManager<TProfile extends NamedProfile> {
  private configPath: string

  constructor(configPath: string) {
    this.configPath = configPath
  }

  getConfigPath(): string {
    return this.configPath
  }

  /**
   * 确保配置文件存在: 不存在时创建默认档案并设为当前档案。
   *
   * @returns 本次是否新建了配置文件(已存在返回 `false`)
   */
  ensureConfig(): boolean {
    if (existsSync(this.configPath)) return false
    this.upsertProfile(this.createDefaultProfile(), true)
    return true
  }

  // #region 核心读写

  /**
   * 读取并解析配置文件。
   *
   * @returns 解析后的配置对象; 文件不存在或内容为空时返回 `null`
   * @throws 文件存在但语法或结构不合法时抛错(不返回 null, 否则调用方会把坏文件当作不存在而覆盖)
   */
  readConfig(): ConfigFile<TProfile> | null {
    if (!existsSync(this.configPath)) return null
    try {
      return parseConfigText(readFileSync(this.configPath, 'utf8')) as ConfigFile<TProfile> | null
    } catch (error) {
      throw new Error(`配置文件格式错误: ${this.configPath}\n${(error as Error).message}`, {cause: error})
    }
  }

  /**
   * 将配置对象序列化并写入配置文件(必要时自动创建目录)。
   *
   * @param config - 要持久化的完整配置对象
   */
  writeConfig(config: ConfigFile<TProfile>): void {
    const dir = dirname(this.configPath)
    if (!existsSync(dir)) mkdirSync(dir, {recursive: true})
    writeFileSync(this.configPath, stringify(config), 'utf8')
  }
  // #endregion

  // #region 档案管理

  /**
   * 获取当前激活的配置档案(profile)。
   *
   * @returns 当前档案对象; 若配置不存在、未设置当前档案或未找到匹配档案则返回 `null`
   */
  getCurrentProfile(): null | TProfile {
    const config = this.readConfig()
    if (!config || !config.current) return null
    return config.profiles.find((profile) => profile.name === config.current) ?? null
  }

  /**
   * 新增或更新一个配置档案(存在则覆盖, 不存在则追加)。
   *
   * @param profile - 要写入的档案对象
   * @param setCurrent - 是否同时将该档案设为当前激活档案, 默认 `false`
   */
  upsertProfile(profile: TProfile, setCurrent = false): void {
    const config = this.readConfig() ?? {current: '', profiles: []}
    const index = config.profiles.findIndex((existing) => existing.name === profile.name)
    if (index === -1) config.profiles.push(profile)
    else config.profiles[index] = profile
    if (setCurrent) config.current = profile.name
    this.writeConfig(config)
  }

  /**
   * 切换当前激活档案为指定名称的档案。
   *
   * @param name - 目标档案名
   * @returns 切换成功返回 `true`; 若无配置或未找到该档案则返回 `false`
   */
  switchProfile(name: string): boolean {
    const config = this.readConfig()
    if (!config || !config.profiles.some((profile) => profile.name === name)) return false
    config.current = name
    this.writeConfig(config)
    return true
  }
  // #endregion

  // 模板方法的可变步骤: 由具体项目提供本项目的默认档案(供 ensureConfig 调用)
  protected abstract createDefaultProfile(): TProfile
}
