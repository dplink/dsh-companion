import type { DragController } from './drag.js'

export type WidgetMode = 'dormant' | 'privacy' | 'yandere'

const MODE_EYE: Record<WidgetMode, string> = {
  dormant: '💤',
  privacy: '👁️',
  yandere: '❤️‍🔥',
}

const MODE_LABEL: Record<WidgetMode, string> = {
  dormant: '休眠 · 不读取',
  privacy: '隐私 · 仅窗口标题',
  yandere: '病娇 · 屏幕截图（V2）',
}

export interface WidgetCardCallbacks {
  onInvoke(): void
  onStop(): void
  onModeChange(mode: WidgetMode): void
}

/**
 * 卡片 DOM 装配层：拖动绑定 + 档位菜单 + 停止键。
 * 逻辑（钳制/持久化/增量计算）在 controller，本层只做绑定。
 */
export function mountWidgetCard(
  root: HTMLElement,
  controller: DragController,
  initialMode: WidgetMode,
  cb: WidgetCardCallbacks,
): { setMode(mode: WidgetMode): void; setStopped(stopped: boolean): void } {
  const card = document.createElement('div')
  card.className = 'widget-card'
  card.innerHTML = `
    <div class="widget-face">
      <span class="widget-eye" data-role="eye" title="">💤</span>
      <span class="widget-name">陪伴挂件</span>
      <button class="widget-ghost" data-role="mode" title="切换收集档位">☰</button>
      <button class="widget-stop" data-role="stop" title="一键停止">✕</button>
    </div>
  `
  root.appendChild(card)

  const menu = document.createElement('div')
  menu.className = 'mode-menu'
  menu.style.display = 'none'
  for (const key of Object.keys(MODE_LABEL) as WidgetMode[]) {
    const item = document.createElement('button')
    item.className = 'mode-item'
    item.dataset['mode'] = key
    item.textContent = MODE_LABEL[key]
    item.addEventListener('click', (e) => {
      e.stopPropagation()
      menu.style.display = 'none'
      cb.onModeChange(key)
    })
    menu.appendChild(item)
  }
  root.appendChild(menu)

  const eye = card.querySelector<HTMLElement>('[data-role="eye"]')!
  const render = (pos: { x: number; y: number }) => {
    card.style.transform = `translate(${pos.x}px, ${pos.y}px)`
  }
  controller.onPositionChange(render)
  render(controller.getPosition())

  const setMode = (mode: WidgetMode) => {
    eye.textContent = MODE_EYE[mode]
    eye.title = MODE_LABEL[mode]
    card.dataset['mode'] = mode
  }
  setMode(initialMode)

  const setStopped = (stopped: boolean) => {
    card.classList.toggle('stopped', stopped)
    const stopBtn = card.querySelector<HTMLElement>('[data-role="stop"]')!
    stopBtn.textContent = stopped ? '▶' : '✕'
    stopBtn.title = stopped ? '恢复陪伴' : '一键停止'
  }

  card.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('[data-role="stop"],[data-role="mode"]')) return
    card.setPointerCapture(e.pointerId)
    controller.begin(e.clientX, e.clientY)
  })
  card.addEventListener('pointermove', (e) => controller.move(e.clientX, e.clientY))
  const finish = () => controller.end()
  card.addEventListener('pointerup', finish)
  card.addEventListener('pointercancel', finish)

  card.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('[data-role="stop"]')) {
      cb.onStop()
      return
    }
    if (t.closest('[data-role="mode"]')) {
      menu.style.display = menu.style.display === 'none' ? 'flex' : 'none'
      return
    }
    if (t.closest('.mode-menu')) return
    cb.onInvoke()
  })

  // 点击卡片外关闭菜单
  document.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-role="mode"]')) menu.style.display = 'none'
  })

  return { setMode, setStopped }
}
