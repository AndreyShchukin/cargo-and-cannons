import { describe, expect, it } from 'vitest'
import {
  FULL_VIEW,
  MAX_ZOOM,
  panBy,
  screenFraction,
  zoomAt,
  zoomOf,
} from '../src/ui/map/mapView.ts'
import { MAP_HEIGHT, MAP_WIDTH } from '../src/ui/map/projection.ts'

describe('map view', () => {
  it('keeps the point under the cursor in place when zooming', () => {
    const focus = { x: 200, y: 150 }
    const before = screenFraction(FULL_VIEW, focus)
    const after = screenFraction(zoomAt(FULL_VIEW, 2, focus), focus)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it('zooms between the whole map and the closest level', () => {
    expect(zoomOf(zoomAt(FULL_VIEW, 0.5, { x: 10, y: 10 }))).toBe(1)
    expect(zoomOf(zoomAt(FULL_VIEW, 100, { x: 10, y: 10 }))).toBe(MAX_ZOOM)
  })

  it('never pans past the edge of the sheet', () => {
    const close = zoomAt(FULL_VIEW, 2, { x: 0, y: 0 })
    expect(panBy(close, 500, 500)).toMatchObject({ x: 0, y: 0 })
    const far = panBy(close, -5000, -5000)
    expect(far.x + far.width).toBeCloseTo(MAP_WIDTH)
    expect(far.y + far.height).toBeCloseTo(MAP_HEIGHT)
  })
})
