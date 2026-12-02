// node-machine-id 是打包成 UMD 的 CJS 模块, Node 的 cjs-module-lexer 识别不出具名导出,
// `import {machineIdSync} from 'node-machine-id'` 在类型检查能通过但运行时会直接抛
// SyntaxError(该包 .d.ts 的声明与实际运行时产物不一致); 必须先默认导入整个模块再解构。
import nodeMachineId from 'node-machine-id'

const {machineIdSync} = nodeMachineId

// machineIdSync 在 Windows 上要执行系统命令, 而校验点分散在 hook/命令/客户端工厂多处,
// 同一进程内只需计算一次
let cachedMachineCode: string | undefined

/**
 * 计算本机机器码。
 *
 * 取操作系统原生 UUID 的 sha256 哈希(node-machine-id 默认行为, 不暴露真实硬件标识),
 * 再按 8 位一组、用短横线分隔格式化成大写字符串, 方便买家人工复制粘贴发给卖家。
 */
export function getMachineCode(): string {
  if (cachedMachineCode !== undefined) return cachedMachineCode

  const hashedId = machineIdSync()
  const groups = hashedId.toUpperCase().match(/.{1,8}/g) ?? [hashedId.toUpperCase()]
  cachedMachineCode = groups.join('-')
  return cachedMachineCode
}
