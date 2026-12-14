import { describe, expect, it } from 'vitest'
import {
  FULL_VIEW,
  MAP_ASPECT,
  fitView,
  fullView,
  type MapView,
  maxZoom,
  openingView,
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
    expect(zoomOf(zoomAt(FULL_VIEW, 100, { x: 10, y: 10 }))).toBe(maxZoom(MAP_ASPECT))
  })

  it('never pans past the edge of the sheet', () => {
    const close = zoomAt(FULL_VIEW, 2, { x: 0, y: 0 })
    expect(panBy(close, 500, 500)).toMatchObject({ x: 0, y: 0 })
    const far = panBy(close, -5000, -5000)
    expect(far.x + far.width).toBeCloseTo(MAP_WIDTH)
    expect(far.y + far.height).toBeCloseTo(MAP_HEIGHT)
  })
})

describe('map view of the whole world', () => {
  it('opens on the sailing waters, the size of the old European sheet', () => {
    const lisbon = { x: 2400, y: 700 }
    const laptop = openingView(16 / 10, lisbon)
    expect(laptop.width).toBeCloseTo(1131)
    expect(laptop.x + laptop.width / 2).toBeCloseTo(lisbon.x)
    const phone = openingView(9 / 19.5, lisbon)
    expect(phone.height).toBeCloseTo(840)
  })

  it('comes four times closer than the opening view, and out to the whole world', () => {
    const wide = 16 / 10
    const opening = openingView(wide, { x: 2400, y: 700 })
    expect(zoomAt(opening, 100, { x: 2400, y: 700 }).width).toBeCloseTo(1131 / 4)
    // the world is wider than a laptop: from farthest out its whole height shows
    expect(zoomAt(opening, 0.001, { x: 2400, y: 700 }).height).toBeCloseTo(MAP_HEIGHT)
  })
})

describe('map view on screens of any shape', () => {
  const tall = 9 / 19.5
  const wide = 21 / 9
  const middle = { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 }

  const onSheet = (view: MapView) =>
    view.x >= -1e-9 &&
    view.y >= -1e-9 &&
    view.x + view.width <= MAP_WIDTH + 1e-9 &&
    view.y + view.height <= MAP_HEIGHT + 1e-9

  it('fills a tall phone screen with a full-height slice of the map', () => {
    const view = fullView(tall, middle)
    expect(view.height).toBeCloseTo(MAP_HEIGHT)
    expect(view.width / view.height).toBeCloseTo(tall)
  })

  it('fills a laptop screen with a full-width band of the map', () => {
    const view = fullView(wide, middle)
    expect(view.width).toBeCloseTo(MAP_WIDTH)
    expect(view.width / view.height).toBeCloseTo(wide)
  })

  it('centres on a point, but not past the edge of the sheet', () => {
    const view = fullView(tall, { x: MAP_WIDTH, y: 0 })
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

  it('never shows past the sheet, however far out or aside', () => {
    for (const aspect of [tall, MAP_ASPECT, wide, 21 / 9]) {
      const out = zoomAt(fullView(aspect, middle), 0.001, { x: 0, y: 0 })
      expect(onSheet(out)).toBe(true)
      expect(onSheet(panBy(out, -9999, 9999))).toBe(true)
      expect(out.width / out.height).toBeCloseTo(aspect)
    }
  })
})
