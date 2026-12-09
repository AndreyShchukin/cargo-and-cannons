import { describe, expect, it } from 'vitest'
import { MAP_BOUNDS } from '../src/ui/map/projection.ts'
import {
  createFog,
  exploredCells,
  FOG_GRID,
  isExplored,
  revealAlong,
  revealAround,
} from '../src/engine/fog.ts'

const lisbon = { lat: 38.7, lon: -9.14 }

describe('fog', () => {
  it('starts with nothing seen and fits in a small save', () => {
    const fog = createFog()
    expect(exploredCells(fog).every((cell) => cell === 0)).toBe(true)
    expect(fog.length).toBeLessThanOrEqual(2400)
  })

  it('lifts within the radius of a point and nowhere else', () => {
    const fog = revealAround(createFog(), lisbon, 60)
    expect(isExplored(fog, lisbon)).toBe(true)
    expect(isExplored(fog, { lat: 39.4, lon: -9.14 })).toBe(true) // 42 miles north
    expect(isExplored(fog, { lat: 40.5, lon: -9.14 })).toBe(false) // 108 miles north
  })

  it('lifts along every stretch sailed, not only at the ends', () => {
    const fog = revealAlong(createFog(), [lisbon, { lat: 38.7, lon: -3 }], 30)
    expect(isExplored(fog, { lat: 38.7, lon: -6 })).toBe(true)
    expect(isExplored(fog, { lat: 40, lon: -6 })).toBe(false)
  })

  it('never forgets what was seen', () => {
    const once = revealAround(createFog(), lisbon, 60)
    const twice = revealAround(once, { lat: 50, lon: 0 }, 60)
    expect(isExplored(twice, lisbon)).toBe(true)
    expect(isExplored(twice, { lat: 50, lon: 0 })).toBe(true)
  })

  it('ignores points off the map', () => {
    const fog = revealAround(createFog(), { lat: 70, lon: 60 }, 60)
    expect(exploredCells(fog).every((cell) => cell === 0)).toBe(true)
    expect(isExplored(fog, { lat: 70, lon: 60 })).toBe(false)
  })

  it('covers the whole map area', () => {
    expect(FOG_GRID.west).toBe(MAP_BOUNDS.west)
    expect(FOG_GRID.south).toBe(MAP_BOUNDS.south)
    expect(FOG_GRID.west + FOG_GRID.cols * FOG_GRID.cellDegrees).toBe(MAP_BOUNDS.east)
    expect(FOG_GRID.south + FOG_GRID.rows * FOG_GRID.cellDegrees).toBe(MAP_BOUNDS.north)
  })
})
