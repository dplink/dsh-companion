import { createDragController } from './widget/drag.js'
import { mountWidgetCard } from './widget/WidgetCard.js'

const CARD_SIZE = { width: 320, height: 160 }

function main(): void {
  const root = document.getElementById('app')
  if (root === null) throw new Error('#app not found')

  const controller = createDragController({
    // Tauri WebView 提供 localStorage；浏览器 dev 模式同样可用
    storage: window.localStorage,
    screen: { width: window.screen.width, height: window.screen.height },
    card: CARD_SIZE,
  })

  mountWidgetCard(root, controller)

  // M3 触发编排接到这里（随机调度经 Tauri event 或点击 summon）
  root.addEventListener('widget:invoke', () => {
    console.log('[widget] invoke (M3 接触发编排)')
  })
}

main()
