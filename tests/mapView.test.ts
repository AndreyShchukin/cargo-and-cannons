import { describe, expect, it } from 'vitest'
import {
  FULL_VIEW,
  MAP_ASPECT,
  fitView,
  fullView,
  openingView,
  showsWholeMap,
  MAX_ZOOM,
  PAN_SLACK,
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

  it('pans only a little past the edge of the sheet', () => {
    const close = zoomAt(FULL_VIEW, 2, { x: 0, y: 0 })
    const near = panBy(close, 5000, 5000)
    expect(near.x).toBeCloseTo(-close.width * PAN_SLACK)
    expect(near.y).toBeCloseTo(-close.height * PAN_SLACK)
    const far = panBy(close, -5000, -5000)
    expect(far.x + far.width).toBeCloseTo(MAP_WIDTH + close.width * PAN_SLACK)
    expect(far.y + far.height).toBeCloseTo(MAP_HEIGHT + close.height * PAN_SLACK)
  })

  it('lets the whole sheet slide aside a little, to clear a card over it', () => {
    const whole = fullView(16 / 10)
    expect(panBy(whole, -5000, 0).x).toBeGreaterThan(whole.x)
  })
})

describe('map view on screens of any shape', () => {
  const tall = 9 / 19.5
  const wide = 21 / 9

  const middle = { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 }

  it('opens a tall phone screen on a full-height slice of the map', () => {
    const view = openingView(tall, middle)
    expect(view.height).toBeCloseTo(MAP_HEIGHT)
    expect(view.width / view.height).toBeCloseTo(tall)
    expect(zoomOf(view)).toBeCloseTo(1)
  })

  it('opens a very wide screen on a full-width band of the map', () => {
    const view = openingView(wide, middle)
    expect(view.width).toBeCloseTo(MAP_WIDTH)
    expect(view.width / view.height).toBeCloseTo(wide)
  })

  it('centres on a point, but not past the edge of the sheet', () => {
    const view = openingView(tall, { x: MAP_WIDTH, y: 0 })
    expect(view.x + view.width).toBeCloseTo(MAP_WIDTH)
    expect(view.y).toBe(0)
  })

  it('keeps the spot and the zoom when the screen changes shape', () => {
    const close = zoomAt(fullView(MAP_ASPECT), 2, { x: 300, y: 200 })
    const turned = fitView(close, tall)
    expect(turned.width / turned.height).toBeCloseTo(tall)
    expect(zoomOf(turned)).toBeCloseTo(2)
    expect(turned.x + turned.width / 2).toBeCloseTo(close.x + close.width / 2)
  })

  it('zooms in and out keeping the screen shape', () => {
    const view = zoomAt(openingView(tall, middle), 3, { x: 400, y: 300 })
    expect(view.width / view.height).toBeCloseTo(tall)
    const out = zoomAt(view, 0.001, { x: 0, y: 0 })
    expect(showsWholeMap(out)).toBe(true)
    expect(out.width / out.height).toBeCloseTo(tall)
  })

  it('opens a laptop screen on the whole sheet, centred on the table', () => {
    const view = openingView(16 / 10, { x: 0, y: 0 })
    expect(showsWholeMap(view)).toBe(true)
    expect(view.y).toBe(0)
    expect(view.x).toBeCloseTo((MAP_WIDTH - view.width) / 2)
  })
})
