/** 触发编排：触发信号 → 组装请求 → 调插件 → 气泡；DSH 不可用时本地兜底（AC-6）。 */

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

export interface CompanionSession {
  handleTrigger(trigger: TriggerKind, context: TriggerContext): Promise<void>
}

export interface SessionDeps {
  client: CompanionClient
  bubble: BubblePresenter
}

export function createCompanionSession(deps: SessionDeps): CompanionSession {
  const { client, bubble } = deps
  let fallbackCursor = Math.floor(Math.random() * FALLBACK_LINES.length)

  return {
    async handleTrigger(trigger, context) {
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
        bubble.show(res.text, { personaName: res.personaName })
      } catch {
        const line = FALLBACK_LINES[fallbackCursor % FALLBACK_LINES.length]!
        fallbackCursor += 1
        bubble.show(line, { personaName: '离线挂件', degraded: true })
      }
    },
  }
}
