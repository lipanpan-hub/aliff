import {join} from 'node:path'
import {type TransportTargetOptions} from 'pino'

import {LOG_DIR_NAME, type LoggerConfig, type LogLevel} from './logger-config.js'

export class TransportFactory {
  constructor(
    private readonly config: LoggerConfig,
    private readonly configDir: string,
  ) {}

  createTargets(): TransportTargetOptions[] {
    const targets: TransportTargetOptions[] = []

    // #region 控制台 transport
    if (this.config.console.isEnabled) {
      targets.push({
        level: this.config.console.level,
        options: {
          colorize: this.config.console.isColorized,
          ignore: 'pid,hostname,scope',
          messageFormat: '[{scope}] {msg}',
          translateTime: 'SYS:yyyy-mm-dd HH:MM:ss.l',
        },
        target: 'pino-pretty',
      })
    }
    // #endregion

    // #region 文件 transport: configDir/logs 下一般日志 app.*.log, 报错日志 error.*.log
    // 两个文件名互不是对方的前缀格式, pino-roll 清理旧文件时不会误删对方
    const {errorFile, frequency, isEnabled: isFileEnabled, level, retainedFileCount} = this.config.file
    if (isFileEnabled) {
      targets.push(this.createRollingFileTarget('app', level, frequency, retainedFileCount))
    }

    if (isFileEnabled && errorFile.isEnabled) {
      // dedupe: false 下 error 级日志会同时进入 app 和 error 两个文件
      targets.push(this.createRollingFileTarget('error', errorFile.level, frequency, errorFile.retainedFileCount))
    }

    // #endregion
    // #region mongodb transport
    if (this.config.mongodb.isEnabled) {
      targets.push({
        level: this.config.mongodb.level,
        options: {
          collection: this.config.mongodb.collection,
          database: this.config.mongodb.database,
          uri: this.config.mongodb.uri,
        },
        target: 'pino-mongodb',
      })
    }
    // #endregion

    return targets
  }

  private createRollingFileTarget(
    fileBaseName: string,
    level: LogLevel,
    frequency: 'daily' | 'hourly',
    retainedFileCount: number,
  ): TransportTargetOptions {
    return {
      level,
      options: {
        dateFormat: frequency === 'hourly' ? 'yyyy-MM-dd-HH' : 'yyyy-MM-dd',
        extension: '.log',
        file: join(this.configDir, LOG_DIR_NAME, fileBaseName),
        frequency,
        limit: {count: retainedFileCount, removeOtherLogFiles: true},
        mkdir: true,
      },
      target: 'pino-roll',
    }
  }
}