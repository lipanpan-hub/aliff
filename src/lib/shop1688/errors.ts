// 1688 能力的统一异常体系, 由命令层交给 oclif 统一输出

export class Shop1688Error extends Error {
  public readonly code: number

  constructor(message: string, code = 500) {
    super(message)
    this.name = 'Shop1688Error'
    this.code = code
  }
}

// AK 无效 / 签名失败 / 未配置 (401)
export class Shop1688AuthError extends Shop1688Error {
  constructor(message = 'AK 无效或已过期') {
    super(message, 401)
    this.name = 'Shop1688AuthError'
  }
}

// 请求参数不合法 (400)
export class Shop1688ParamError extends Shop1688Error {
  constructor(message = '请求参数不合法') {
    super(message, 400)
    this.name = 'Shop1688ParamError'
  }
}

// 请求被限流 (429)
export class Shop1688RateLimitError extends Shop1688Error {
  constructor(message = '请求被限流，请稍后重试') {
    super(message, 429)
    this.name = 'Shop1688RateLimitError'
  }
}

// 服务端异常 / 网络异常 (500)
export class Shop1688ServiceError extends Shop1688Error {
  constructor(message = '服务异常，请稍后重试') {
    super(message, 500)
    this.name = 'Shop1688ServiceError'
  }
}
