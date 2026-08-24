import { createDragController } from './widget/drag.js'
import { mountWidgetCard, type WidgetMode } from './widget/WidgetCard.js'
import { createBubblePresenter } from './widget/bubble.js'
import { mountBubble } from './widget/bubble-dom.js'
import { createCompanionClient } from './api/companion.js'
import { createCompanionSession } from './session.js'

const CARD_SIZE = { width: 320, height: 160 }
const BUBBLE_AUTO_HIDE_MS = 12_000
const PLUGIN_BASE = 'http://127.0.0.1:3080'

/** 浏览器 dev 模式（无 Tauri）下降级运行：无事件、无命令，直接走 HTTP。 */
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

async function tauriInvoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> {
  if (!isTauri) return undefined
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke(cmd, args)
}

async function main(): Promise<void> {
  const root = document.getElementById('app')
  if (root === null) throw new Error('#app not found')

  const controller = createDragController({
    storage: window.localStorage,
    screen: { width: window.screen.width, height: window.screen.height },
    card: CARD_SIZE,
  })

  const bubble = createBubblePresenter({ autoHideMs: BUBBLE_AUTO_HIDE_MS })
  mountBubble(root, bubble)

  const client = createCompanionClient(fetch, PLUGIN_BASE)
  const session = createCompanionSession({ client, bubble })

  let mode: WidgetMode = 'privacy'
  const card = mountWidgetCard(root, controller, mode, {
    onInvoke: () => {
      // 点击召唤：走后端（带真实标题快照与护栏），浏览器模式直连插件
      if (isTauri) void tauriInvoke('invoke_popup')
      else void session.handleTrigger('click', { mode, recentTitles: [] })
    },
    onStop: () => {
      stopped = !stopped
      card.setStopped(stopped)
      void tauriInvoke('set_stopped', { stopped })
      bubble.show(stopped ? '（已停止陪伴，随时叫我）' : '（陪伴恢复啦）', { personaName: '挂件' })
    },
    onModeChange: (m) => {
      mode = m
      card.setMode(m)
      void tauriInvoke('set_mode', { mode: m })
      bubble.show(
        m === 'dormant' ? '（休眠模式：我不会看你在做什么，只静静陪着）' : `（已切换：${m === 'privacy' ? '隐私 · 仅窗口标题' : '病娇 · 屏幕截图（V2）'}）`,
        { personaName: '挂件' },
      )
    },
  })
  let stopped = false

  if (isTauri) {
    const { listen } = await import('@tauri-apps/api/event')
    interface PopupEvent {
      trigger: 'random' | 'click'
      mode: string
      recent_titles: Array<{ app: string; title: string }>
    }
    await listen<PopupEvent>('companion://popup', (e) => {
      void session.handleTrigger(e.payload.trigger, {
        mode: e.payload.mode,
        recentTitles: e.payload.recent_titles ?? [],
      })
    })
  } else {
    console.info('[widget] 浏览器 dev 模式：Tauri 事件不可用，仅点击直连插件可用')
  }
}

void main()
