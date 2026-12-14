import { describe, expect, it } from 'vitest'
import { PORT_POSITIONS, type GeoPoint } from '../src/data/map.ts'
import { STARTING_SHIP_SPEED } from '../src/data/player.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { findSeaPath, type SeaPath } from '../src/engine/navigation.ts'
import { cellAt, isAtSea, nearestWaterCell, seaGrid, worldSeaGrid } from '../src/engine/seaGrid.ts'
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

  it('finds open water next to every port, on the fine grid or the world one', () => {
    for (const portId of PORT_IDS) {
      // Ports past Europe's fine grid (or, like Arkhangelsk, on water it leaves out) use the world's.
      const position = PORT_POSITIONS[portId]
      expect(
        nearestWaterCell(seaGrid(), position) ?? nearestWaterCell(worldSeaGrid(), position, 3),
      ).toBeDefined()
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
    expect(days('madeira')).toBeLessThanOrEqual(7)
    expect(days('gdansk')).toBeGreaterThanOrEqual(20)
    expect(days('gdansk')).toBeLessThanOrEqual(26)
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

describe('the oceans of the world', () => {
  const world = worldSeaGrid()
  const at = (lat: number, lon: number): GeoPoint => ({ lat, lon })

  /** Every turn of a voyage off Europe's fine grid lies on the world's open water. */
  const staysAtSea = (path: SeaPath) =>
    path.points
      .slice(1, -1)
      .filter((p) => cellAt(seaGrid(), p) === undefined)
      .every((p) => isAtSea(world, p))

  it.each([
    ['round the Cape to Goa', PORT_POSITIONS.lisbon, at(15.5, 73.8)],
    ['through Bab-el-Mandeb to Mocha', PORT_POSITIONS.lisbon, at(13.32, 43.25)],
    ['through Hormuz into the Gulf', PORT_POSITIONS.lisbon, at(29.5, 48.6)],
    ['through the Sunda Strait or Malacca to Macau', PORT_POSITIONS.venice, at(22.2, 113.55)],
    ['across the Atlantic to Havana', PORT_POSITIONS.seville, at(23.13, -82.36)],
    ['round the North Cape to Arkhangelsk', PORT_POSITIONS.gdansk, at(64.55, 40.55)],
  ])('sails %s', (_, from, to) => {
    const path = pathBetween(from, to)
    expect(path.points[0]).toEqual(from)
    expect(path.points.at(-1)).toEqual(to)
    expect(staysAtSea(path)).toBe(true)
  })

  it('keeps the strait of Malacca open', () => {
    const path = pathBetween(at(5.5, 97), at(1.25, 104.2))
    expect(path.distance).toBeLessThan(800)
  })

  it('sails out of Europe on its fine grid', () => {
    const path = pathBetween(PORT_POSITIONS.genoa, at(15.5, 73.8))
    expect(crossesMeridian(path, -5.6, 35.7, 36.2)).toBe(true)
  })

  it('leaves voyages within Europe as they were', () => {
    expect(findSeaPath(PORT_POSITIONS.lisbon, PORT_POSITIONS.gdansk)).toEqual(
      findSeaPath(PORT_POSITIONS.lisbon, PORT_POSITIONS.gdansk, seaGrid()),
    )
  })

  it('does not sail into the Caspian, which no sea reaches', () => {
    expect(findSeaPath(PORT_POSITIONS.lisbon, at(42, 51))).toBeUndefined()
  })
})
