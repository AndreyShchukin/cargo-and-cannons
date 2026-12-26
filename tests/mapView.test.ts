import { describe, expect, it } from 'vitest'
import {FULL_VIEW, MAP_ASPECT, fitView, bufferedCamera, canReuseSheet, keepInView, resizeCamera, sheetTransform, fullView, type MapView, maxZoom, moveCamera, sheetStyle, openingView, panBy, screenFraction, zoomAt, zoomOf, zoomStages, zoomStep, snapToStage } from '../src/ui/map/mapView.ts'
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

describe('painted map window', () => {
  const start = { x: 1700, y: 620, width: 390, height: 844 }
  const initial = { view: start, sheet: start }

  it('moves both layers across the existing sheet on short pans', () => {
    const first = moveCamera(initial, panBy(start, 12, 4), 390)
    const next = moveCamera(first, panBy(first.view, -25, 61), 390)
    expect(next.sheet).toBe(first.sheet)
    expect(next.view).toEqual(panBy(start, -13, 65))
    expect(moveCamera(next, { ...next.view }, 390)).toBe(next)
  })

  it('keeps a port over the same tap point as a direct SVG viewBox', () => {
    for (const [width, height] of [[390, 844], [844, 390], [1440, 900]] as const) {
      const view = openingView(width / height, { x: 2400, y: 700 }, width)
      const panned = moveCamera({ view, sheet: view }, panBy(view, 40, -35), width)
      const camera = moveCamera(panned, panBy(panned.view, -17, 20), width)
      const { sheet } = camera
      const style = sheetStyle(camera)
      const w = (parseFloat(style.width) * width) / 100
      const h = w / style.aspectRatio
      const [, x, y] = /translate3d\(([^%]+)%, ([^%]+)%/.exec(style.transform) ?? []
      const port = { x: 2390, y: 696 }
      const expected = screenFraction(camera.view, port)
      const onSheet = screenFraction(sheet, port)
      expect(w * (onSheet.x + Number(x) / 100)).toBeCloseTo(width * expected.x)
      expect(h * (onSheet.y + Number(y) / 100)).toBeCloseTo(height * expected.y)
      expect(w).toBeLessThanOrEqual(width + 640.001)
      expect(h).toBeLessThanOrEqual(height + 640.001)
    }
  })

  it('keeps long drags covered without rebuilding the sheet for every step', () => {
    let camera = initial
    let redraws = 0
    for (let step = 0; step < 100; step++) {
      const next = moveCamera(camera, panBy(camera.view, -6, 3), 390)
      if (next.sheet !== camera.sheet) redraws++
      const { sheet, view } = next
      expect(sheet.x).toBeLessThanOrEqual(view.x)
      expect(sheet.y).toBeLessThanOrEqual(view.y)
      expect(sheet.x + sheet.width).toBeGreaterThanOrEqual(view.x + view.width)
      expect(sheet.y + sheet.height).toBeGreaterThanOrEqual(view.y + view.height)
      camera = next
    }
    expect(redraws).toBeGreaterThan(1)
    expect(redraws).toBeLessThan(12)
  })

  it('clamps the painted sheet at the corners of the world', () => {
    for (const dx of [-MAP_WIDTH, MAP_WIDTH]) {
      for (const dy of [-MAP_HEIGHT, MAP_HEIGHT]) {
        const view = panBy(start, dx, dy)
        const { sheet } = moveCamera(initial, view, 390)
        expect(sheet.x).toBeGreaterThanOrEqual(0)
        expect(sheet.y).toBeGreaterThanOrEqual(0)
        expect(sheet.x + sheet.width).toBeLessThanOrEqual(MAP_WIDTH)
        expect(sheet.y + sheet.height).toBeLessThanOrEqual(MAP_HEIGHT)
        expect(sheet.x <= view.x && sheet.y <= view.y).toBe(true)
        expect(sheet.x + sheet.width >= view.x + view.width).toBe(true)
        expect(sheet.y + sheet.height >= view.y + view.height).toBe(true)
      }
    }
  })

  it('draws a fresh margin around the new view on zoom or rotation', () => {
    const moved = moveCamera(initial, panBy(start, 20, -10), 390)
    for (const view of [zoomAt(moved.view, 1.5, { x: 1800, y: 800 }), fitView(moved.view, 2)]) {
      const next = moveCamera(moved, view, 390)
      expect(next).toEqual(bufferedCamera(view, 390))
      expect(next.view).toBe(view)
    }
  })
})

describe('touch gestures on a mobile chart', () => {
  const box = { width: 430, height: 800 }
  const centre = { x: 2300, y: 750 }
  const view = openingView(box.width / box.height, centre, box.width)
  const camera = bufferedCamera(view, box.width)

  it('keeps a moving focus over the same pixel when a pinch settles', () => {
    const point = { x: centre.x - 34, y: centre.y + 21 }
    const next = panBy(zoomAt(view, 1.5, point), 16, -30)
    expect(canReuseSheet(camera, next)).toBe(true)
    const transform = sheetTransform(camera, next)
    const [, scale, x, y] = /scale\(([^)]+)\) translate3d\(([^%]+)%, ([^%]+)%/.exec(transform) ?? []
    const fraction = screenFraction(camera.sheet, point)
    const width = parseFloat(sheetStyle(camera).width) * box.width / 100
    const height = width / sheetStyle(camera).aspectRatio
    const settled = screenFraction(moveCamera(camera, next, box.width).view, point)
    expect(Number(scale) * (fraction.x + Number(x) / 100) * width).toBeCloseTo(settled.x * box.width)
    expect(Number(scale) * (fraction.y + Number(y) / 100) * height).toBeCloseTo(settled.y * box.height)
  })

  it('redraws at the sheet edge and before temporary magnification gets excessive', () => {
    expect(canReuseSheet(camera, panBy(view, 20, 20))).toBe(true)
    expect(canReuseSheet(camera, panBy(view, view.width, 0))).toBe(false)
    expect(canReuseSheet(camera, zoomAt(view, 0.5, centre))).toBe(false)
    expect(canReuseSheet(camera, zoomAt(view, 2, centre))).toBe(false)
  })

  it('keeps labels and the sheet fixed as browser bars retract and return', () => {
    let current = camera
    for (const height of [810, 845, 900, 852, 800]) {
      current = resizeCamera(current, current.view, box.width, { ...box, height })
      expect(current.sheet).toBe(camera.sheet)
      expect(sheetStyle(current)).toEqual(sheetStyle(camera))
      expect(current.view.height / current.view.width).toBeCloseTo(height / box.width)
      expect(screenFraction(current.view, centre).y * height).toBeCloseTo(box.height / 2)
    }
  })

  it('refits on rotation and stays inside the world even when the browser grows', () => {
    const rotated = resizeCamera(camera, view, box.width, { width: 932, height: 370 })
    expect(rotated.sheet).not.toBe(camera.sheet)
    expect(rotated.view).toEqual(fitView(view, 932 / 370))
    const world = fullView(box.width / box.height)
    const expanded = resizeCamera({ view: world, sheet: world }, world, box.width, { ...box, height: 932 })
    expect(expanded.view.height).toBeCloseTo(MAP_HEIGHT)
    expect(expanded.view.y).toBeCloseTo(0)
  })
})

describe('zoom by stages', () => {
  const aspect = 1440 / 900
  const lisbon = { x: 2400, y: 700 }

  it('has only four zooms: the world, the sailing chart and two closer looks', () => {
    const stages = zoomStages(aspect)
    expect(stages).toHaveLength(4)
    expect(stages[0]).toBe(1)
    expect(stages[1]).toBeCloseTo(zoomOf(openingView(aspect, lisbon)))
    expect(stages.at(-1)).toBeCloseTo(maxZoom(aspect))
    expect(stages[3]! / stages[2]!).toBeCloseTo(2)
  })

  it('moves one stage at a time and stops at both ends', () => {
    const stages = zoomStages(aspect)
    let view = fullView(aspect)
    for (const stage of stages.slice(1)) {
      view = zoomStep(view, 1, lisbon)
      expect(zoomOf(view)).toBeCloseTo(stage)
    }
    expect(zoomStep(view, 1, lisbon)).toBe(view)
    view = zoomStep(view, -1, lisbon)
    expect(zoomOf(view)).toBeCloseTo(stages.at(-2)!)
    expect(zoomStep(fullView(aspect), -1, lisbon)).toEqual(fullView(aspect))
  })

  it('snaps a pinch that ended between stages to the next stage', () => {
    const stages = zoomStages(aspect)
    const between = zoomAt(fullView(aspect), (stages[2]! + stages[3]!) / 2, lisbon)
    expect(zoomOf(zoomStep(between, 1, lisbon))).toBeCloseTo(stages[3]!)
    expect(zoomOf(zoomStep(between, -1, lisbon))).toBeCloseTo(stages[2]!)
  })

  it('snaps a finished pinch to the nearest stage', () => {
    const stages = zoomStages(aspect)
    const near2 = zoomAt(fullView(aspect), stages[2]! * 1.2, lisbon)
    expect(zoomOf(snapToStage(near2, lisbon))).toBeCloseTo(stages[2]!)
    const near3 = zoomAt(fullView(aspect), stages[3]! / 1.3, lisbon)
    expect(zoomOf(snapToStage(near3, lisbon))).toBeCloseTo(stages[3]!)
    const exact = zoomAt(fullView(aspect), stages[1]!, lisbon)
    expect(snapToStage(exact, lisbon)).toBe(exact)
  })
})

describe('turning the phone', () => {
  const upright = { x: 900, y: 300, width: 400, height: 800 }
  const sideways = { x: 700, y: 520, width: 800, height: 400 }

  it('puts the ship in the middle, clear of the papers along the edges', () => {
    const ship = { x: 910, y: 640 }
    const turned = keepInView(upright, sideways, ship)
    expect(turned.width).toBe(sideways.width)
    expect(turned.x + turned.width / 2).toBeCloseTo(ship.x)
    expect(turned.y + turned.height / 2).toBeCloseTo(ship.y)
  })

  it('leaves the chart alone when the captain was looking elsewhere', () => {
    expect(keepInView(upright, sideways, { x: 100, y: 100 })).toBe(sideways)
  })

  it('does not move the chart to the ship while a window edge is dragged', () => {
    const view = openingView(1.6, { x: 2400, y: 700 }, 1440)
    const ship = { x: view.x + view.width * 0.3, y: 700 }
    const camera = { view, sheet: view }
    const dragged = resizeCamera(camera, view, 1440, { width: 1400, height: 900 }, ship)
    expect(dragged.view).toEqual(fitView(view, 1400 / 900))
  })

  it('keeps her when the phone tells its new width and height one after the other', () => {
    const phone = { width: 402, height: 874 }
    const turned = { width: 874, height: 402 }
    const steps = [
      [turned],
      [{ width: 874, height: 874 }, turned],
      [{ width: 402, height: 402 }, turned],
    ]
    const ship = { x: 2400, y: 700 }
    const start = openingView(phone.width / phone.height, ship, phone.width)
    for (const boxes of steps) {
      let camera = { view: start, sheet: start }
      let width = phone.width
      for (const box of boxes) {
        camera = resizeCamera(camera, camera.view, width, box, ship)
        width = box.width
      }
      const { x, y } = screenFraction(camera.view, ship)
      expect(x).toBeCloseTo(0.5)
      expect(y).toBeCloseTo(0.5)
      expect(camera.view.width / camera.view.height).toBeCloseTo(turned.width / turned.height)
    }
  })
})
