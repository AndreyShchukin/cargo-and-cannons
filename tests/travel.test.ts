import { describe, expect, it } from 'vitest'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { STARTING_SHIP_SPEED } from '../src/data/player.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { distanceBetween, findRoute, positionAlong, travelDays } from '../src/engine/travel.ts'

describe('distanceBetween', () => {
  it('counts 60 nautical miles per degree of latitude', () => {
    expect(distanceBetween({ lat: 40, lon: 0 }, { lat: 41, lon: 0 })).toBeCloseTo(60)
  })

  it('shrinks degrees of longitude away from the equator', () => {
    const atEquator = distanceBetween({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })
    const north = distanceBetween({ lat: 60, lon: 0 }, { lat: 60, lon: 1 })
    expect(north).toBeCloseTo(atEquator / 2, 1)
  })
})

describe('findRoute', () => {
  it('goes round Denmark from Lisbon to Gdansk', () => {
    const route = findRoute('lisbon', 'gdansk')
    expect(route.nodes[0]).toBe('lisbon')
    expect(route.nodes.at(-1)).toBe('gdansk')
    expect(route.nodes).toContain('skagen')
    expect(route.distance).toBeGreaterThan(
      distanceBetween(PORT_POSITIONS.lisbon, PORT_POSITIONS.gdansk),
    )
  })

  it('enters the Mediterranean through Gibraltar', () => {
    expect(findRoute('lisbon', 'genoa').nodes).toContain('gibraltar')
    expect(findRoute('antwerp', 'alexandria').nodes).toContain('gibraltar')
  })

  it('never passes through a third port', () => {
    for (const from of PORT_IDS) {
      for (const to of PORT_IDS) {
        const inner = findRoute(from, to).nodes.slice(1, -1)
        for (const portId of PORT_IDS) expect(inner).not.toContain(portId)
      }
    }
  })

  it('is the same length both ways', () => {
    expect(findRoute('madeira', 'alexandria').distance).toBeCloseTo(
      findRoute('alexandria', 'madeira').distance,
    )
  })

  it('has one point per node', () => {
    const route = findRoute('genoa', 'antwerp')
    expect(route.points).toHaveLength(route.nodes.length)
  })
})

describe('travelDays', () => {
  it('rounds up and never drops below one day', () => {
    expect(travelDays(10, 170)).toBe(1)
    expect(travelDays(171, 170)).toBe(2)
  })

  it('gives the starting barge short and long hops', () => {
    const days = (to: 'madeira' | 'gdansk') =>
      travelDays(findRoute('lisbon', to).distance, STARTING_SHIP_SPEED)
    expect(days('madeira')).toBeLessThanOrEqual(4)
    expect(days('gdansk')).toBeGreaterThanOrEqual(10)
    expect(days('gdansk')).toBeLessThanOrEqual(14)
  })
})

describe('positionAlong', () => {
  const route = findRoute('lisbon', 'antwerp')

  it('starts in the departure port and ends in the destination', () => {
    const start = positionAlong(route, 0).point
    const end = positionAlong(route, 1).point
    expect(start.lat).toBeCloseTo(PORT_POSITIONS.lisbon.lat)
    expect(start.lon).toBeCloseTo(PORT_POSITIONS.lisbon.lon)
    expect(end.lat).toBeCloseTo(PORT_POSITIONS.antwerp.lat)
    expect(end.lon).toBeCloseTo(PORT_POSITIONS.antwerp.lon)
  })

  it('heads roughly north along the coast of Portugal at the start', () => {
    const { heading } = positionAlong(findRoute('lisbon', 'gdansk'), 0.05)
    expect(heading < 30 || heading > 330).toBe(true)
  })
})
