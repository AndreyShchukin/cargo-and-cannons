import { describe, expect, it } from 'vitest'
import { findRoute } from '../src/engine/travel.ts'
import { dockPoint, pointAlong, voyagePath } from '../src/ui/map/voyagePath.ts'

describe('voyagePath', () => {
  it('runs from berth to berth through the waypoints', () => {
    const route = findRoute('lisbon', 'genoa')
    const path = voyagePath(route, 'lisbon', 'genoa')
    expect(path[0]).toEqual(dockPoint('lisbon'))
    expect(path.at(-1)).toEqual(dockPoint('genoa'))
    expect(path).toHaveLength(route.points.length)
  })
})

describe('pointAlong', () => {
  const path = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ]

  it('starts and ends on the path ends', () => {
    expect(pointAlong(path, 0).at).toEqual({ x: 0, y: 0 })
    expect(pointAlong(path, 1).at).toEqual({ x: 10, y: 10 })
  })

  it('always stays on the drawn line', () => {
    expect(pointAlong(path, 0.25).at).toEqual({ x: 5, y: 0 })
    expect(pointAlong(path, 0.75).at).toEqual({ x: 10, y: 5 })
  })

  it('heads along the current stretch, clockwise from up', () => {
    expect(pointAlong(path, 0.25).heading).toBeCloseTo(90)
    expect(pointAlong(path, 0.75).heading).toBeCloseTo(180)
  })
})
