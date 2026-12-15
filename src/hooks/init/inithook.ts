import {Hook} from '@oclif/core'
import {ToolConfigManager} from '../../lib/config/index.js'


const hook: Hook<'init'> = async function (options) {

  // #region 配置文件初始化
  // 确保 configDir 下存在 config.yml,不存在则创建含默认档案的配置文件
  const configManager = ToolConfigManager.fromConfigDir(options.config.configDir)
  // --json 模式下 stdout 只能输出 JSON 信封, 钩子的提示信息必须静默
  const isJsonMode = process.argv.includes('--json')
  if (!isJsonMode) {
    this.log(configManager.getConfigPath())
  }
  if (configManager.ensureConfig() && !isJsonMode) {
    this.log(`已创建默认配置文件: ${configManager.getConfigPath()}`)
  }
  // #endregion

  // #region 授权校验
  // 第一道校验(进程入口): 命令 id 为空代表没有匹配到具体命令(如裸 --help), 放行交给 oclif
  // #endregion

}

export default hook
