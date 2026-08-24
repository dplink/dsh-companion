import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createBubblePresenter } from './bubble.js'

describe('createBubblePresenter', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('show 后可见，超时自动隐藏', () => {
    const states: Array<{ visible: boolean; text: string }> = []
    const p = createBubblePresenter({ autoHideMs: 8000 })
    p.subscribe((s) => states.push({ visible: s.visible, text: s.text }))
    p.show('喵呜~ 主人加油')
    expect(states.at(-1)).toEqual({ visible: true, text: '喵呜~ 主人加油' })
    vi.advanceTimersByTime(8000)
    expect(states.at(-1)?.visible).toBe(false)
  })

  it('新消息替换旧消息并重置自动隐藏计时', () => {
    const p = createBubblePresenter({ autoHideMs: 5000 })
    p.show('第一句')
    vi.advanceTimersByTime(4000)
    p.show('第二句')
    // 若未重置：4000+5000>5000 早已隐藏；重置后此刻应仍可见
    vi.advanceTimersByTime(4000)
    expect(p.state().visible).toBe(true)
    expect(p.state().text).toBe('第二句')
    vi.advanceTimersByTime(1000)
    expect(p.state().visible).toBe(false)
  })

  it('dismiss 立即隐藏并取消计时器', () => {
    const p = createBubblePresenter({ autoHideMs: 5000 })
    p.show('快消失')
    p.dismiss()
    expect(p.state().visible).toBe(false)
    const seen: boolean[] = []
    p.subscribe((s) => seen.push(s.visible))
    vi.advanceTimersByTime(10000)
    expect(seen.every((v) => v === false)).toBe(true)
  })

  it('携带元信息（人设名/降级标记）', () => {
    const p = createBubblePresenter({ autoHideMs: 1000 })
    p.show('本地兜底', { personaName: '内置陪伴', degraded: true })
    expect(p.state()).toMatchObject({
      visible: true,
      text: '本地兜底',
      meta: { personaName: '内置陪伴', degraded: true },
    })
  })
})
