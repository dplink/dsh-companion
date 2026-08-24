import { describe, it, expect } from 'vitest'
import { createDragController } from './drag.js'
import { makeStorage } from '../testing/storage-fixture.js'

const SCREEN = { width: 1920, height: 1080 }
const CARD = { width: 320, height: 160 }

function setup(initial = { x: 100, y: 100 }) {
  const applied: { x: number; y: number }[] = []
  const storage = makeStorage()
  storage.setItem('companion.position', JSON.stringify(initial))
  const controller = createDragController({ storage, screen: SCREEN, card: CARD })
  controller.onPositionChange((pos) => applied.push({ ...pos }))
  return { controller, applied, storage }
}

describe('createDragController', () => {
  it('初始位置从存储加载并钳制', () => {
    const { controller } = setup({ x: -10, y: 60 })
    expect(controller.getPosition()).toEqual({ x: 0, y: 60 })
  })

  it('pointer 拖动位移累加到位置并通知监听者', () => {
    const { controller, applied } = setup()
    controller.begin(200, 300)
    controller.move(250, 330) // +50, +30
    expect(controller.getPosition()).toEqual({ x: 150, y: 130 })
    expect(applied.at(-1)).toEqual({ x: 150, y: 130 })
  })

  it('拖动过程中位置始终钳制在屏幕内', () => {
    const { controller } = setup()
    controller.begin(0, 0)
    controller.move(-500, -500)
    expect(controller.getPosition()).toEqual({ x: 0, y: 0 })
    controller.move(9999, 0)
    expect(controller.getPosition()).toEqual({ x: SCREEN.width - CARD.width, y: 100 })
  })

  it('未 begin 的 move 被忽略（防串扰）', () => {
    const { controller } = setup()
    controller.move(400, 400)
    expect(controller.getPosition()).toEqual({ x: 100, y: 100 })
  })

  it('end 后位置写入持久化存储', () => {
    const { controller, storage } = setup()
    controller.begin(0, 0)
    controller.move(60, 40)
    controller.end()
    expect(JSON.parse(storage.getItem('companion.position')!)).toEqual({ x: 160, y: 140 })
  })
})
