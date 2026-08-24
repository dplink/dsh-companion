import { describe, it, expect } from 'vitest'
import {
  buildSystemPrompt,
  buildUserPrompt,
  redactSensitiveTitles,
  SENSITIVE_APP_KEYWORDS,
} from './prompt.js'
import type { PersonaResolution } from './persona.js'

const PERSONA: PersonaResolution = {
  name: '洛芙',
  content: '# 洛芙\n可爱女仆人设，口头禅「喵呜~」，自称「小洛芙」。',
  source: 'soul-md',
}

describe('buildSystemPrompt', () => {
  it('包含人设卡完整内容与陪伴职责说明', () => {
    const sys = buildSystemPrompt(PERSONA, 'privacy')
    expect(sys).toContain('# 洛芙')
    expect(sys).toContain('口头禅「喵呜~」')
    expect(sys).toContain('主动陪伴')
  })

  it('各收集档位对应不同的上下文说明', () => {
    const dormant = buildSystemPrompt(PERSONA, 'dormant')
    const privacy = buildSystemPrompt(PERSONA, 'privacy')
    expect(dormant).not.toBe(privacy)
    expect(privacy).toContain('活动窗口标题')
    expect(dormant).toContain('不读取')
  })

  it('包含输出长度约束（防啰嗦）', () => {
    expect(buildSystemPrompt(PERSONA, 'dormant')).toMatch(/1-3\s*句|不超过/)
  })
})

describe('redactSensitiveTitles', () => {
  it('密码管理器类应用标题被打码，普通标题保留', () => {
    const titles = [
      { app: 'Bitwarden', title: '我的密码库 - Bitwarden' },
      { app: 'Code', title: 'main.ts - VSCode' },
    ]
    const out = redactSensitiveTitles(titles)
    expect(out[0]?.title).not.toContain('我的密码库')
    expect(out[0]?.title).toMatch(/\[已打码/)
    expect(out[1]?.title).toBe('main.ts - VSCode')
  })

  it('黑名单关键词大小写不敏感', () => {
    const out = redactSensitiveTitles([{ app: '1PASSWORD', title: 'Vault' }])
    expect(out[0]?.title).toMatch(/\[已打码/)
  })
})

describe('buildUserPrompt', () => {
  it('随机触发：描述触发方式与打码后的行为上下文', () => {
    const user = buildUserPrompt({
      trigger: 'random',
      behaviorContext: {
        mode: 'privacy',
        recentTitles: [{ app: 'Bitwarden', title: '我的密码库 - Bitwarden' }, { app: 'Code', title: 'main.ts' }],
      },
    })
    expect(user).toContain('随机')
    expect(user).not.toContain('我的密码库')
    expect(user).toContain('main.ts')
  })

  it('休眠模式：明确说明没有读取任何用户行为', () => {
    const user = buildUserPrompt({ trigger: 'click', behaviorContext: { mode: 'dormant' } })
    expect(user).toContain('未读取')
  })

  it('点击触发：体现是被用户召唤', () => {
    expect(buildUserPrompt({ trigger: 'click', behaviorContext: { mode: 'dormant' } })).toContain('点击')
  })
})
