import { describe, expect, it } from 'vitest'
import { placeTooltip, POINTER_GAP } from '../src/ui/map/tooltipPlacement.ts'

const map = { width: 800, height: 500 }
const tooltip = { width: 220, height: 160 }

const inside = (spot: { x: number; y: number }) =>
  spot.x >= 0 &&
  spot.y >= 0 &&
  spot.x + tooltip.width <= map.width &&
  spot.y + tooltip.height <= map.height

describe('placing a port tooltip', () => {
  it('sits centred below a port with room under it', () => {
    expect(placeTooltip({ x: 400, y: 100 }, tooltip, map)).toEqual({ x: 290, y: 114 })
  })

  it('goes above a port near the bottom edge', () => {
    const spot = placeTooltip({ x: 400, y: 450 }, tooltip, map)
    expect(spot.y + tooltip.height).toBeLessThan(450)
  })

  it('slides in from the left and right edges', () => {
    expect(placeTooltip({ x: 5, y: 100 }, tooltip, map).x).toBe(8)
    expect(placeTooltip({ x: 795, y: 100 }, tooltip, map).x).toBe(800 - 220 - 8)
  })

  it('stays inside the map for ports in every corner', () => {
    for (const x of [0, 400, 800])
      for (const y of [0, 250, 500]) expect(inside(placeTooltip({ x, y }, tooltip, map))).toBe(true)
  })

  it('keeps inside a map barely taller than the tooltip', () => {
    const small = { width: 300, height: 200 }
    const spot = placeTooltip({ x: 150, y: 100 }, tooltip, small)
    expect(spot.y).toBeGreaterThanOrEqual(8)
    expect(spot.y + tooltip.height).toBeLessThanOrEqual(200)
  })

  it('keeps a wider gap from the mouse pointer when asked', () => {
    expect(placeTooltip({ x: 400, y: 100 }, tooltip, map, POINTER_GAP).y).toBe(100 + POINTER_GAP)
  })
})
