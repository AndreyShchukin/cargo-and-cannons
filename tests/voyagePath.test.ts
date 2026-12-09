import { describe, expect, it } from 'vitest'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { project, unproject } from '../src/ui/map/projection.ts'
import { pointAlong, portPoint, remainingPath, voyagePath } from '../src/ui/map/voyagePath.ts'

describe('voyagePath', () => {
  it('starts and ends exactly in the ports', () => {
    const path = voyagePath(findSeaPath(PORT_POSITIONS.lisbon, PORT_POSITIONS.genoa)?.points ?? [])
    expect(path[0]).toEqual(portPoint('lisbon'))
    expect(path.at(-1)).toEqual(portPoint('genoa'))
  })

  it('has no sharp turns', () => {
    const path = voyagePath(findSeaPath(PORT_POSITIONS.lisbon, PORT_POSITIONS.gdansk)?.points ?? [])
    const headings = path.slice(1).map((p, i) => {
      const a = path[i] ?? p
      return (Math.atan2(p.x - a.x, a.y - p.y) * 180) / Math.PI
    })
    const turns = headings.slice(1).map((h, i) => {
      const d = Math.abs(h - (headings[i] ?? h)) % 360
      return d > 180 ? 360 - d : d
    })
    expect(Math.max(...turns)).toBeLessThan(15)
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

describe('remainingPath', () => {
  const path = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ]

  it('starts at the ship and keeps the turns still ahead', () => {
    expect(remainingPath(path, 0.25)).toEqual([
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ])
    expect(remainingPath(path, 0.75)).toEqual([
      { x: 10, y: 5 },
      { x: 10, y: 10 },
    ])
  })
})

describe('unproject', () => {
  it('turns a map point back into the same degrees', () => {
    const back = unproject(project({ lat: 43.2, lon: 5.4 }))
    expect(back.lat).toBeCloseTo(43.2)
    expect(back.lon).toBeCloseTo(5.4)
  })
})
