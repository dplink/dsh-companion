/** 气泡展示器：纯状态机（DOM 装配在 mountBubble 薄层），自动隐藏计时可被替换/取消。 */

export interface BubbleMeta {
  personaName?: string
  /** DSH 不可用时的本地兜底台词标记。 */
  degraded?: boolean
}

export interface BubbleState {
  visible: boolean
  text: string
  meta: BubbleMeta
}

export interface BubblePresenter {
  state(): BubbleState
  subscribe(listener: (s: BubbleState) => void): () => void
  show(text: string, meta?: BubbleMeta): void
  dismiss(): void
}

export interface BubbleOptions {
  autoHideMs: number
}

const HIDDEN: BubbleState = { visible: false, text: '', meta: {} }

export function createBubblePresenter(options: BubbleOptions): BubblePresenter {
  const { autoHideMs } = options
  let state: BubbleState = HIDDEN
  let timer: ReturnType<typeof setTimeout> | null = null
  const listeners = new Set<(s: BubbleState) => void>()

  const notify = (next: BubbleState): void => {
    state = next
    for (const l of listeners) l(state)
  }

  const clearTimer = (): void => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  return {
    state: () => state,
    subscribe(l) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    show(text, meta = {}) {
      clearTimer()
      notify({ visible: true, text, meta })
      timer = setTimeout(() => {
        timer = null
        notify({ ...HIDDEN })
      }, autoHideMs)
    },
    dismiss() {
      clearTimer()
      if (state.visible) notify({ ...HIDDEN })
    },
  }
}
