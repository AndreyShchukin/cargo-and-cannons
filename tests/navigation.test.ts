import { describe, expect, it } from 'vitest'
import { PORT_POSITIONS, type GeoPoint } from '../src/data/map.ts'
import { STARTING_SHIP_SPEED } from '../src/data/player.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { findSeaPath, type SeaPath } from '../src/engine/navigation.ts'
import { isAtSea, nearestWaterCell, seaGrid } from '../src/engine/seaGrid.ts'
import { travelDays } from '../src/engine/travel.ts'
import { project, type MapPoint } from '../src/ui/map/projection.ts'
import { inCarvedChannel, isOnLand, samples } from './coast.ts'

/** Ports sit on the coast or up an estuary, so the first and last stretch may touch land. */
const HARBOUR_RADIUS = 9

const pathBetween = (from: GeoPoint, to: GeoPoint): SeaPath => {
  const path = findSeaPath(from, to)
  if (!path) throw new Error('no sea path')
  return path
}

const portPath = (from: keyof typeof PORT_POSITIONS, to: keyof typeof PORT_POSITIONS) =>
  pathBetween(PORT_POSITIONS[from], PORT_POSITIONS[to])

/** True when some stretch of the path crosses the given line of longitude between two latitudes. */
const crossesMeridian = (path: SeaPath, lon: number, south: number, north: number): boolean =>
  path.points.slice(1).some((b, i) => {
    const a = path.points[i] ?? b
    if (a.lon > lon === b.lon > lon) return false
    const lat = a.lat + ((b.lat - a.lat) * (lon - a.lon)) / (b.lon - a.lon)
    return lat >= south && lat <= north
  })

const pairs = PORT_IDS.flatMap((from) =>
  PORT_IDS.filter((to) => from < to).map((to) => [from, to] as const),
)

describe('sea grid', () => {
  it('knows open sea from land', () => {
    const grid = seaGrid()
    expect(isAtSea(grid, { lat: 40, lon: -15 })).toBe(true)
    expect(isAtSea(grid, { lat: 40.4, lon: -3.7 })).toBe(false) // Madrid
    expect(isAtSea(grid, { lat: 55, lon: 17 })).toBe(true) // Baltic
  })

  it('finds open water next to every port', () => {
    for (const portId of PORT_IDS) {
      expect(nearestWaterCell(seaGrid(), PORT_POSITIONS[portId])).toBeDefined()
    }
  })
})

describe('findSeaPath', () => {
  it.each(pairs)('%s to %s stays at sea', (from, to) => {
    const path = portPath(from, to).points.map(project)
    const start = path[0]
    const end = path.at(-1)
    if (!start || !end) throw new Error('empty path')
    const away = (p: MapPoint) =>
      Math.hypot(p.x - start.x, p.y - start.y) > HARBOUR_RADIUS &&
      Math.hypot(p.x - end.x, p.y - end.y) > HARBOUR_RADIUS
    const onLand = samples(path).filter(away).filter(isOnLand)
    const offChannel = onLand.filter((p) => !inCarvedChannel(p))
    expect(offChannel.map(({ x, y }) => `${x.toFixed(0)},${y.toFixed(0)}`)).toEqual([])
  })

  it('starts and ends exactly where asked', () => {
    const path = portPath('lisbon', 'genoa')
    expect(path.points[0]).toEqual(PORT_POSITIONS.lisbon)
    expect(path.points.at(-1)).toEqual(PORT_POSITIONS.genoa)
  })

  it('enters the Baltic through the Sound', () => {
    const path = portPath('lisbon', 'gdansk')
    expect(path.points.some((p) => p.lat > 57)).toBe(true)
    expect(crossesMeridian(path, 12.7, 55.3, 56.3)).toBe(true)
  })

  it('enters the Mediterranean through Gibraltar', () => {
    expect(crossesMeridian(portPath('lisbon', 'genoa'), -5.6, 35.7, 36.2)).toBe(true)
    expect(crossesMeridian(portPath('antwerp', 'alexandria'), -5.6, 35.7, 36.2)).toBe(true)
  })

  it('is about the same length both ways', () => {
    const there = portPath('madeira', 'alexandria').distance
    const back = portPath('alexandria', 'madeira').distance
    expect(Math.abs(there - back) / there).toBeLessThan(0.05)
  })

  it('sails between any two points at sea, not only ports', () => {
    const path = pathBetween({ lat: 45, lon: -12 }, { lat: 34, lon: 25 })
    expect(path.distance).toBeGreaterThan(1500)
  })

  it('refuses to start far inland', () => {
    expect(findSeaPath({ lat: 40.4, lon: -3.7 }, PORT_POSITIONS.lisbon)).toBeUndefined()
  })

  it('keeps the starting ship to short and long hops', () => {
    const days = (to: 'madeira' | 'gdansk') =>
      travelDays(portPath('lisbon', to).distance, STARTING_SHIP_SPEED)
    expect(days('madeira')).toBeLessThanOrEqual(4)
    expect(days('gdansk')).toBeGreaterThanOrEqual(10)
    expect(days('gdansk')).toBeLessThanOrEqual(14)
  })
})

describe('the wider map', () => {
  it('reaches the Black Sea through the Dardanelles and the Bosphorus', () => {
    const path = findSeaPath(PORT_POSITIONS.genoa, { lat: 43.0, lon: 34.0 })
    expect(path).toBeDefined()
  })

  it('sails up the Norwegian coast past the old edge of the map', () => {
    const path = findSeaPath(PORT_POSITIONS.antwerp, { lat: 64.0, lon: 6.0 })
    expect(path).toBeDefined()
  })
})
