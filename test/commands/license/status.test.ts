import {runCommand} from '@oclif/test'
import {expect} from 'chai'

// license:status 属于授权豁免命令, 用于验证授权模块能在未激活状态下正常输出本机信息
describe('license status', () => {
  it('shows machine code', async () => {
    const {stdout} = await runCommand('license status')
    expect(stdout).to.contain('本机机器码')
  })
})
