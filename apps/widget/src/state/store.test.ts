import { describe, it, expect } from 'vitest'
import { clampPosition, loadPosition, defaultPosition } from './store.js'
import { makeStorage } from '../testing/storage-fixture.js'

const SCREEN = { width: 1920, height: 1080 }
const CARD = { width: 320, height: 160 }

describe('clampPosition', () => {
  it('负坐标被钳制回 0（卡片不越出左/上边缘）', () => {
    expect(clampPosition({ x: -50, y: -30 }, SCREEN, CARD)).toEqual({ x: 0, y: 0 })
  })

  it('超出右/下边缘的位置被钳制到屏幕内侧（保留完整卡片可见）', () => {
    expect(clampPosition({ x: 1900, y: 1050 }, SCREEN, CARD)).toEqual({
      x: SCREEN.width - CARD.width,
      y: SCREEN.height - CARD.height,
    })
  })

  it('屏幕内的合法位置原样保留', () => {
    expect(clampPosition({ x: 100, y: 200 }, SCREEN, CARD)).toEqual({ x: 100, y: 200 })
  })
})

describe('loadPosition', () => {
  it('持久化数据缺失/损坏时返回默认位置', () => {
    const storage = makeStorage()
    expect(loadPosition(storage, SCREEN, CARD)).toEqual(defaultPosition)

    storage.setItem('companion.position', 'not-json')
    expect(loadPosition(storage, SCREEN, CARD)).toEqual(defaultPosition)

    storage.setItem('companion.position', JSON.stringify({ x: 'a', y: true }))
    expect(loadPosition(storage, SCREEN, CARD)).toEqual(defaultPosition)
  })

  it('读取持久化位置并经过边界钳制', () => {
    const storage = makeStorage()
    storage.setItem('companion.position', JSON.stringify({ x: -50, y: 100 }))
    expect(loadPosition(storage, SCREEN, CARD)).toEqual({ x: 0, y: 100 })
  })
})
