// SkillHub 能力命令基类: 承接 BaseCommand 的授权/日志/JSON 信封能力

import * as inquirer from '@inquirer/prompts'

import {BaseCommand} from '../base-command.js'

import {SkillhubServiceContainer} from './service-container.js'

export abstract class SkillhubCommand extends BaseCommand {
  protected createServices(): SkillhubServiceContainer {
    return new SkillhubServiceContainer(this.config.configDir)
  }

  // 需要调用网关的命令统一前置校验, 避免把 "AK 未配置" 包装成服务异常
  protected requireAk(services: SkillhubServiceContainer): void {
    if (!services.hasAk()) {
      this.error(`AK 未配置，请先运行: ${this.config.bin} config set YOUR_AK`)
    }
  }

  // 交互补全采购单号
  protected async promptDraftNo(): Promise<string> {
    return this.promptRequiredText(
      '请输入采购单号(88SYT 开头):',
      '--draft-no 88SYT20260324419012',
    )
  }

  // 交易类写操作二次确认: --yes 或交互确认后才继续
  protected async confirmWrite(action: string, isConfirmed: boolean): Promise<void> {
    if (isConfirmed) return

    this.assertCanPrompt('--yes')
    const confirmed = await inquirer.confirm({default: false, message: `确认${action}？`})
    if (!confirmed) this.error('已取消操作')
  }
}
