/** 触发编排：触发信号 → 组装请求 → 调插件 → 气泡；DSH 不可用时本地兜底（AC-6）。
 *
 * M4 降级断路器：连续失败 3 次进入降级（不再请求插件，直接兜底），
 * 每 60s 放行一次探测请求；任一次成功即恢复并清零失败计数。
 */

import type { CompanionClient, PopupRequestWire } from './api/companion.js'
import type { BubblePresenter } from './widget/bubble.js'

export type TriggerKind = 'random' | 'click'

export interface TriggerContext {
  mode: string
  recentTitles: Array<{ app: string; title: string }>
}

/** DSH 不可用时的本地兜底台词（轮换，不重复刷屏）。 */
const FALLBACK_LINES = [
  '（DSH 没启动喵……不过小挂件还在哦）',
  '（连不上大脑了，先陪我发会儿呆？）',
  '（后端睡着了，等你把它叫醒）',
  '（离线模式：静静陪着你也行）',
] as const

/** 连续失败多少次进入降级。 */
const FAILURE_THRESHOLD = 3
/** 降级期间探测间隔（毫秒）。 */
const PROBE_INTERVAL_MS = 60_000

export interface CompanionSession {
  handleTrigger(trigger: TriggerKind, context: TriggerContext): Promise<void>
}

export interface SessionDeps {
  client: CompanionClient
  bubble: BubblePresenter
  /** 时间源（默认 Date.now），注入便于测试断路器。 */
  now?: () => number
}

export function createCompanionSession(deps: SessionDeps): CompanionSession {
  const { client, bubble, now = Date.now } = deps
  let fallbackCursor = Math.floor(Math.random() * FALLBACK_LINES.length)
  let consecutiveFailures = 0
  let degraded = false
  /** 降级期间下一次允许探测的时刻（ms）。 */
  let probeNotBefore = 0

  const showFallback = () => {
    const line = FALLBACK_LINES[fallbackCursor % FALLBACK_LINES.length]!
    fallbackCursor += 1
    bubble.show(line, { personaName: '离线挂件', degraded: true })
  }

  return {
    async handleTrigger(trigger, context) {
      // 降级且未到探测时刻：不发请求，直接兜底
      if (degraded && now() < probeNotBefore) {
        showFallback()
        return
      }

      const request: PopupRequestWire = {
        mode: context.mode,
        trigger,
        behaviorContext: {
          mode: context.mode,
          recentTitles: context.mode === 'dormant' ? [] : context.recentTitles,
        },
      }
      try {
        const res = await client.popup(request)
        consecutiveFailures = 0
        degraded = false
        bubble.show(res.text, { personaName: res.personaName })
      } catch {
        consecutiveFailures += 1
        if (!degraded && consecutiveFailures >= FAILURE_THRESHOLD) {
          degraded = true
        }
        if (degraded) {
          probeNotBefore = now() + PROBE_INTERVAL_MS
        }
        showFallback()
      }
    },
  }
}
