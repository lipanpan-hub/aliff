#!/usr/bin/env node
// 构建最后一步: 混淆 dist/ 下已编译的 JS, 让 npm run build 产出的就是直接可发布的代码,
// pack:win / pack:tarballs 等打包命令不用额外关心这一步。
// license 校验模块是破解者最想绕过的部分, 单独给更强的混淆强度, 其余代码走常规强度即可。
import JavaScriptObfuscator from 'javascript-obfuscator'
import {readFileSync, writeFileSync} from 'node:fs'
import {readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const DIST_DIR = fileURLToPath(new URL('../dist/', import.meta.url))

// 破解者最想绕过的部分: license 校验本身、触发校验的 init hook、业务命令基类与数据出口工厂
const STRONG_PATH_PATTERNS = [
  /[/\\]lib[/\\]license[/\\]/,
  /[/\\]commands[/\\]license[/\\]/,
  /[/\\]hooks[/\\]init[/\\]/,
  /[/\\]lib[/\\]base-command/,
  /[/\\]lib[/\\]twitterapi[/\\]client/,
  /[/\\]lib[/\\]apidirect[/\\]client/,
]

const BASE_OPTIONS = {
  compact: true,
  controlFlowFlattening: true,
  deadCodeInjection: false,
  // oclif 依赖清晰的报错栈, debugProtection/selfDefending 这类反调试手段在 Node CLI 场景
  // 容易把正常报错也搞乱, 价值有限, 明确关闭而不是用默认值(避免以后库升级默认值变了踩坑)
  debugProtection: false,
  identifierNamesGenerator: 'hexadecimal',
  numbersToExpressions: true,
  renameGlobals: false,
  selfDefending: false,
  simplify: true,
  // tsc 编译出的是 ESM(import/export), 必须显式声明, 否则按 script 语法解析会直接报错
  sourceType: 'module',
  splitStrings: false,
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayThreshold: 0.75,
  target: 'node',
  transformObjectKeys: true,
  unicodeEscapeSequence: false,
}

const STRONG_OPTIONS = {
  ...BASE_OPTIONS,
  controlFlowFlatteningThreshold: 1,
  deadCodeInjection: true,
  deadCodeInjectionThreshold: 0.4,
  splitStrings: true,
  splitStringsChunkLength: 6,
  stringArrayEncoding: ['rc4'],
  stringArrayThreshold: 1,
  unicodeEscapeSequence: true,
}

const NORMAL_OPTIONS = {
  ...BASE_OPTIONS,
  controlFlowFlatteningThreshold: 0.5,
}

async function collectJsFiles(dir) {
  const entries = await readdir(dir, {withFileTypes: true})
  const files = []
  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectJsFiles(fullPath)))
    } else if (entry.isFile() && fullPath.endsWith('.js')) {
      files.push(fullPath)
    }
  }

  return files
}

function isStrongTarget(filePath) {
  return STRONG_PATH_PATTERNS.some((pattern) => pattern.test(filePath))
}

async function main() {
  const files = await collectJsFiles(DIST_DIR)
  let strongCount = 0
  let normalCount = 0

  for (const filePath of files) {
    const isStrong = isStrongTarget(filePath)
    const source = readFileSync(filePath, 'utf8')
    const obfuscated = JavaScriptObfuscator.obfuscate(source, isStrong ? STRONG_OPTIONS : NORMAL_OPTIONS).getObfuscatedCode()
    writeFileSync(filePath, obfuscated, 'utf8')
    if (isStrong) strongCount += 1
    else normalCount += 1
  }

  console.log(`混淆完成: 常规强度 ${normalCount} 个文件, 加强强度(license 相关) ${strongCount} 个文件`)
}

await main()
