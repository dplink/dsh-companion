import { describe, it, expect } from 'vitest'
import { resolvePersona, parseSoulMdSettings } from './persona.js'

const SOUL_MD = {
  cards: {
    洛芙: '# 洛芙\n可爱女仆人设，口头禅「喵呜~」',
    猫娘: '# 猫娘\n活泼猫娘人设',
  },
  active: '洛芙',
  sessions: { 'session-a': '猫娘', 'session-bad': '不存在的卡' },
  workspaces: { 'C:\\dev\\proj': '猫娘' },
}

describe('resolvePersona', () => {
  it('会话级选择优先（session > workspace > active）', () => {
    const r = resolvePersona({ soulMd: SOUL_MD, sessionId: 'session-a', workspacePath: 'C:\\dev\\proj' })
    expect(r).toMatchObject({ name: '猫娘', source: 'soul-md' })
  })

  it('会话引用失效时回退到工作区选择', () => {
    const r = resolvePersona({ soulMd: SOUL_MD, sessionId: 'session-bad', workspacePath: 'C:\\dev\\proj' })
    expect(r).toMatchObject({ name: '猫娘', source: 'soul-md' })
  })

  it('无会话匹配时用工作区选择', () => {
    const r = resolvePersona({ soulMd: SOUL_MD, workspacePath: 'C:\\dev\\proj' })
    expect(r).toMatchObject({ name: '猫娘', source: 'soul-md' })
  })

  it('无会话/工作区匹配时用默认卡（active）', () => {
    const r = resolvePersona({ soulMd: SOUL_MD })
    expect(r).toMatchObject({ name: '洛芙', source: 'soul-md' })
  })

  it('active 为空字符串表示禁用人设 → 跳过 soul-md 层', () => {
    const r = resolvePersona({ soulMd: { ...SOUL_MD, active: '' }, custom: '自定义人设文本' })
    expect(r).toMatchObject({ content: '自定义人设文本', source: 'custom' })
  })

  it('soul-md 缺失/无可用卡时回退到请求级自定义人设', () => {
    const r = resolvePersona({ soulMd: { cards: {}, active: '' }, custom: '自定义人设文本' })
    expect(r).toMatchObject({ content: '自定义人设文本', source: 'custom' })
  })

  it('全部来源缺失时回退到内置默认人设', () => {
    const r = resolvePersona({})
    expect(r.source).toBe('builtin')
    expect(r.content.length).toBeGreaterThan(0)
    expect(r.name.length).toBeGreaterThan(0)
  })

  it('解析结果携带人设卡完整内容', () => {
    const r = resolvePersona({ soulMd: SOUL_MD })
    expect(r.content).toBe(SOUL_MD.cards['洛芙'])
  })
})

describe('parseSoulMdSettings', () => {
  it('从 settings.yaml 文本解析 soul-md 命名空间', () => {
    const yaml = [
      'other-plugin:',
      '  foo: 1',
      'soul-md:',
      '  cards:',
      '    洛芙: |',
      '      # 洛芙',
      '      可爱女仆',
      '  active: 洛芙',
    ].join('\n')
    const parsed = parseSoulMdSettings(yaml)
    expect(parsed).toBeDefined()
    expect(parsed?.cards['洛芙']).toContain('可爱女仆')
    expect(parsed?.active).toBe('洛芙')
  })

  it('缺失 soul-md 节 / 非法 YAML / 非对象 均返回 undefined（不抛异常）', () => {
    expect(parseSoulMdSettings('foo: 1')).toBeUndefined()
    expect(parseSoulMdSettings(':::not yaml')).toBeUndefined()
    expect(parseSoulMdSettings('- 1\n- 2')).toBeUndefined()
  })
})
