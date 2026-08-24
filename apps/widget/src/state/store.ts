export interface Position {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

const STORAGE_KEY = 'companion.position'

export const defaultPosition: Position = { x: 40, y: 40 }

/** 将卡片位置钳制到屏幕可视区内（卡片完整可见，不越出任何边缘）。 */
export function clampPosition(pos: Position, screen: Size, card: Size): Position {
  const maxX = Math.max(0, screen.width - card.width)
  const maxY = Math.max(0, screen.height - card.height)
  return {
    x: Math.min(Math.max(0, pos.x), maxX),
    y: Math.min(Math.max(0, pos.y), maxY),
  }
}

/** 从持久化存储读取位置；缺失/损坏时回退默认位置，并经过边界钳制。 */
export function loadPosition(storage: Storage, screen: Size, card: Size): Position {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        typeof (parsed as Position).x === 'number' &&
        typeof (parsed as Position).y === 'number'
      ) {
        return clampPosition(parsed as Position, screen, card)
      }
    } catch {
      // 损坏数据 → 回退默认
    }
  }
  return clampPosition(defaultPosition, screen, card)
}

/** 将当前位置写入持久化存储。 */
export function savePosition(storage: Storage, pos: Position): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(pos))
}
