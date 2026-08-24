import type { BubblePresenter } from './bubble.js'

/** 气泡 DOM 装配薄层：订阅 presenter 渲染，点击气泡关闭。 */
export function mountBubble(root: HTMLElement, presenter: BubblePresenter): void {
  const el = document.createElement('div')
  el.className = 'widget-bubble'
  el.style.display = 'none'
  root.appendChild(el)

  presenter.subscribe((s) => {
    if (!s.visible) {
      el.style.display = 'none'
      return
    }
    el.innerHTML = ''
    const line = document.createElement('div')
    line.className = 'bubble-text'
    line.textContent = s.text
    el.appendChild(line)
    const meta = document.createElement('div')
    meta.className = 'bubble-meta'
    meta.textContent = s.meta.degraded ? `${s.meta.personaName ?? ''} · 离线` : (s.meta.personaName ?? '')
    el.appendChild(meta)
    el.style.display = 'block'
  })

  el.addEventListener('click', () => presenter.dismiss())
}
