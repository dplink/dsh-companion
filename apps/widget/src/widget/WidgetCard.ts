import type { DragController } from './drag.js'

/**
 * 卡片 DOM 装配层：把 pointer 事件接到 DragController，把位置渲染到 transform。
 * 逻辑（钳制/持久化/增量计算）全部在 controller 中，本层只做绑定。
 */
export function mountWidgetCard(root: HTMLElement, controller: DragController): void {
  const card = document.createElement('div')
  card.className = 'widget-card'
  card.innerHTML = `
    <div class="widget-face">
      <span class="widget-eye" data-role="privacy-eye" title="休眠模式">💤</span>
      <span class="widget-name">挂件</span>
      <button class="widget-stop" data-role="stop" title="一键停止">✕</button>
    </div>
  `
  root.appendChild(card)

  const render = (pos: { x: number; y: number }) => {
    card.style.transform = `translate(${pos.x}px, ${pos.y}px)`
  }

  controller.onPositionChange(render)
  render(controller.getPosition())

  // 拖动绑定（排除按钮区域，避免点击停止键触发拖动）
  card.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('[data-role="stop"]')) return
    card.setPointerCapture(e.pointerId)
    controller.begin(e.clientX, e.clientY)
  })
  card.addEventListener('pointermove', (e) => {
    controller.move(e.clientX, e.clientY)
  })
  const finish = () => controller.end()
  card.addEventListener('pointerup', finish)
  card.addEventListener('pointercancel', finish)

  // 点击（无位移）→ 主动召唤（M3 接触发编排，先挂占位事件）
  card.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-role="stop"]')) return
    card.dispatchEvent(new CustomEvent('widget:invoke', { bubbles: true }))
  })
}
