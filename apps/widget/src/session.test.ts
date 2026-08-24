import { describe, it, expect } from 'vitest'
import { createCompanionSession } from './session.js'
import type { CompanionClient, PopupRequestWire } from './api/companion.js'
import type { BubblePresenter } from './widget/bubble.js'

function makeDeps() {
  const captured: PopupRequestWire[] = []
  let reply: { text: string; personaName: string; personaSource: string } | Error =
    { text: '喵呜~ 在写代码呀', personaName: '洛芙', personaSource: 'soul-md' }
  const client: CompanionClient = {
    async health() {
      return { ok: true, plugin: 'dsh-companion', version: '0.1.0' }
    },
    async popup(req) {
      captured.push(req)
      if (reply instanceof Error) throw reply
      return reply
    },
  }
  const shown: Array<{ text: string; meta: { personaName?: string; degraded?: boolean } }> = []
  const bubble: BubblePresenter = {
    state: () => ({ visible: shown.length > 0, text: shown.at(-1)?.text ?? '', meta: shown.at(-1)?.meta ?? {} }),
    subscribe: () => () => {},
    show: (text, meta = {}) => shown.push({ text, meta }),
    dismiss: () => {},
  }
  return { captured, shown, setReply: (r: typeof reply) => (reply = r), client, bubble }
}

describe('createCompanionSession', () => {
  it('随机触发：携带当前档位与标题上下文调插件，成功台词上气泡', async () => {
    const d = makeDeps()
    const session = createCompanionSession({ client: d.client, bubble: d.bubble })
    await session.handleTrigger('random', {
      mode: 'privacy',
      recentTitles: [{ app: 'Code', title: 'main.ts' }],
    })
    expect(d.captured[0]).toMatchObject({ mode: 'privacy', trigger: 'random' })
    expect(d.captured[0]?.behaviorContext.recentTitles).toEqual([{ app: 'Code', title: 'main.ts' }])
    expect(d.shown.at(-1)).toMatchObject({ text: '喵呜~ 在写代码呀', meta: { personaName: '洛芙' } })
  })

  it('休眠档触发：上下文不带任何窗口标题', async () => {
    const d = makeDeps()
    const session = createCompanionSession({ client: d.client, bubble: d.bubble })
    await session.handleTrigger('click', { mode: 'dormant', recentTitles: [] })
    expect(d.captured[0]?.behaviorContext.recentTitles).toEqual([])
    expect(d.captured[0]?.behaviorContext.mode).toBe('dormant')
  })

  it('插件失败（DSH 未启动）→ 本地兜底台词并标记 degraded', async () => {
    const d = makeDeps()
    d.setReply(Object.assign(new Error('network'), { status: 0 }))
    const session = createCompanionSession({ client: d.client, bubble: d.bubble })
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    expect(d.shown.at(-1)?.meta.degraded).toBe(true)
    expect(d.shown.at(-1)?.text.length).toBeGreaterThan(0)
  })

  it('兜底台词不重复（随机轮换）', async () => {
    const d = makeDeps()
    d.setReply(Object.assign(new Error('network'), { status: 0 }))
    const session = createCompanionSession({ client: d.client, bubble: d.bubble })
    const texts = new Set<string>()
    for (let i = 0; i < 4; i++) {
      await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
      texts.add(d.shown.at(-1)?.text ?? '')
    }
    expect(texts.size).toBeGreaterThan(1)
  })
})

describe('createCompanionSession 降级断路器（M4）', () => {
  const fail = Object.assign(new Error('network'), { status: 0 })
  const ok = { text: '恢复啦~', personaName: '洛芙', personaSource: 'soul-md' }

  it('连续失败 3 次进入降级：后续触发不再请求插件，直接本地兜底', async () => {
    const d = makeDeps()
    d.setReply(fail)
    let t = 0
    const session = createCompanionSession({ client: d.client, bubble: d.bubble, now: () => t })
    for (let i = 0; i < 3; i++) {
      t += 1_000
      await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    }
    expect(d.captured.length).toBe(3)
    t += 1_000 // 降级窗口内（远未到 60s）
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    expect(d.captured.length).toBe(3) // 没有第 4 次请求
    expect(d.shown.at(-1)?.meta.degraded).toBe(true)
  })

  it('降级冷却期（60s）过后发一次探测：成功则恢复正常调用', async () => {
    const d = makeDeps()
    d.setReply(fail)
    let t = 0
    const session = createCompanionSession({ client: d.client, bubble: d.bubble, now: () => t })
    for (let i = 0; i < 3; i++) {
      t += 1_000
      await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    }
    t += 61_000 // 越过 60s 探测间隔
    d.setReply(ok)
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    expect(d.captured.length).toBe(4) // 探测请求发出
    expect(d.shown.at(-1)).toMatchObject({ text: '恢复啦~', meta: { personaName: '洛芙' } })
    // 恢复后：后续触发正常走插件
    t += 1_000
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    expect(d.captured.length).toBe(5)
  })

  it('探测仍失败：继续降级并重置冷却窗口', async () => {
    const d = makeDeps()
    d.setReply(fail)
    let t = 0
    const session = createCompanionSession({ client: d.client, bubble: d.bubble, now: () => t })
    for (let i = 0; i < 3; i++) {
      t += 1_000
      await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    }
    t += 61_000
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] }) // 探测失败
    expect(d.captured.length).toBe(4)
    t += 30_000 // 仍在新的冷却窗口内
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    expect(d.captured.length).toBe(4) // 不再探测
    expect(d.shown.at(-1)?.meta.degraded).toBe(true)
  })

  it('成功会清零失败计数：2 失败 + 1 成功 + 2 失败后仍未降级', async () => {
    const d = makeDeps()
    let t = 0
    const session = createCompanionSession({ client: d.client, bubble: d.bubble, now: () => t })
    d.setReply(fail)
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    d.setReply(ok)
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    d.setReply(fail)
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    await session.handleTrigger('random', { mode: 'dormant', recentTitles: [] })
    expect(d.captured.length).toBe(5) // 全程未断流，第 5 次仍发出请求
  })
})
