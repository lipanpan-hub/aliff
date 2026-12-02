import {runCommand} from '@oclif/test'
import {expect} from 'chai'

// help 属于授权豁免命令, 未激活的机器上也能运行, 适合作为脚手架冒烟测试
describe('help', () => {
  it('shows usage', async () => {
    const {stdout} = await runCommand('help')
    expect(stdout).to.contain('USAGE')
  })
})
