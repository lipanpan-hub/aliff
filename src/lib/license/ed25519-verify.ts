import {createPublicKey, verify} from 'node:crypto'

// 只需要验签能力, 不提供签名/生成密钥的代码, 减少产品侧的攻击面(签名能力只留在卖家本机的 lic 工具里)。
export function verifyCanonical(canonical: string, signatureBase64: string, publicKeyPem: string): boolean {
  try {
    const publicKey = createPublicKey(publicKeyPem)
    return verify(null, Buffer.from(canonical, 'utf8'), publicKey, Buffer.from(signatureBase64, 'base64'))
  } catch {
    return false
  }
}
