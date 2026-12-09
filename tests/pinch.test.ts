import { describe, expect, it } from 'vitest'
import { fullView, pinchBy, screenFraction, zoomOf } from '../src/ui/map/mapView.ts'

const BOX = { width: 400, height: 800 }
const VIEW = fullView(BOX.width / BOX.height)

describe('pinch', () => {
  it('zooms in by how far the fingers spread, keeping the spot between them', () => {
    const before = [
      { x: 150, y: 400 },
      { x: 250, y: 400 },
    ] as const
    const after = [
      { x: 100, y: 400 },
      { x: 300, y: 400 },
    ] as const
    const focus = {
      x: VIEW.x + (200 / BOX.width) * VIEW.width,
      y: VIEW.y + (400 / BOX.height) * VIEW.height,
    }
    const view = pinchBy(VIEW, before, after, BOX)
    expect(zoomOf(view)).toBeCloseTo(2)
    expect(screenFraction(view, focus).x).toBeCloseTo(0.5)
    expect(screenFraction(view, focus).y).toBeCloseTo(0.5)
  })

  it('pans with the fingers when they move together', () => {
    const zoomed = pinchBy(
      VIEW,
      [
        { x: 150, y: 400 },
        { x: 250, y: 400 },
      ],
      [
        { x: 100, y: 400 },
        { x: 300, y: 400 },
      ],
      BOX,
    )
    const moved = pinchBy(
      zoomed,
      [
        { x: 100, y: 400 },
        { x: 300, y: 400 },
      ],
      [
        { x: 80, y: 400 },
        { x: 280, y: 400 },
      ],
      BOX,
    )
    expect(zoomOf(moved)).toBeCloseTo(zoomOf(zoomed))
    expect(moved.x).toBeCloseTo(zoomed.x + (20 * zoomed.width) / BOX.width)
  })

  it('ignores fingers on top of each other', () => {
    const same = [
      { x: 10, y: 10 },
      { x: 10, y: 10 },
    ] as const
    expect(pinchBy(VIEW, same, same, BOX)).toEqual(VIEW)
  })
})
