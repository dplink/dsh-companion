import { clampPosition, loadPosition, savePosition, type Position, type Size } from '../state/store.js'

export interface DragControllerOptions {
  storage: Storage
  screen: Size
  card: Size
}

export interface DragController {
  getPosition(): Position
  onPositionChange(listener: (pos: Position) => void): void
  begin(pointerX: number, pointerY: number): void
  move(pointerX: number, pointerY: number): void
  end(): void
}

/**
 * 拖动控制器：把 pointer 位移增量累加到卡片位置，
 * 全程钳制在屏幕可视区内，拖动结束写入持久化存储。
 */
export function createDragController(options: DragControllerOptions): DragController {
  const { storage, screen, card } = options
  let pos = loadPosition(storage, screen, card)
  let origin: { x: number; y: number; pos: Position } | null = null
  const listeners = new Set<(pos: Position) => void>()

  function apply(next: Position): void {
    pos = clampPosition(next, screen, card)
    for (const l of listeners) l(pos)
  }

  return {
    getPosition: () => pos,
    onPositionChange(l) {
      listeners.add(l)
    },
    begin(pointerX, pointerY) {
      origin = { x: pointerX, y: pointerY, pos: { ...pos } }
    },
    move(pointerX, pointerY) {
      if (origin === null) return
      apply({
        x: origin.pos.x + (pointerX - origin.x),
        y: origin.pos.y + (pointerY - origin.y),
      })
    },
    end() {
      if (origin === null) return
      origin = null
      savePosition(storage, pos)
    },
  }
}
