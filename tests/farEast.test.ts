import { describe, expect, it } from 'vitest'
import { GOODS } from '../src/data/goods.ts'
import { isColonialPort } from '../src/data/licences.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORT_MILES } from '../src/data/portMiles.ts'
import { seaMiles } from '../src/engine/passengers.ts'
import { BIG_MARKETS, MARKET_SCALE, PORTS, PORT_IDS, hopsFromHome, tradedGoods, type PortId } from '../src/data/ports.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { cellAt, neighbourCells, worldSeaGrid } from '../src/engine/seaGrid.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { distanceBetween, onChart, wrapLongitude } from '../src/engine/travel.ts'
import { fixAlong, stretchOf } from '../src/engine/voyage.ts'
import { chartCopies, chartShift, MAP_WIDTH } from '../src/ui/map/projection.ts'
import { GAME_STATE_VERSION, START_PORTS, createGame, tradeRightHere, type GameState } from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const FAR_EAST: readonly PortId[] = ['malacca', 'bantam', 'ambon', 'macao', 'nagasaki', 'manila']
const NEW_PORTS: readonly PortId[] = [...FAR_EAST, 'acapulco']
const NEW_GOODS = ['silk', 'porcelain'] as const

const inPort = (portId: PortId): GameState => ({
  ...createGame(1),
  location: { kind: 'port', portId },
  quietUntil: 1e9,
})

const buyersOf = (goodId: string): PortId[] =>
  PORT_IDS.filter((port) => (PORTS[port].consumes as readonly string[]).includes(goodId))

describe('the Far East', () => {
  it('has six ports reachable by sea from Goa, and Acapulco on the Pacific shore of New Spain', () => {
    for (const portId of FAR_EAST) {
      expect(PORTS[portId].region).toBe('farEast')
      expect(findSeaPath(PORT_POSITIONS.goa, PORT_POSITIONS[portId])).toBeDefined()
    }
    expect(PORTS.acapulco.region).toBe('newWorld')
  }, 60_000)

  it('sends Chinese silk and porcelain out of Macao and Manila, to Japan, Europe and Mexico', () => {
    for (const goodId of NEW_GOODS) {
      expect(GOODS[goodId].home).toBe('farEast')
      expect(PORTS.macao.produces).toContain(goodId)
      expect(PORTS.manila.produces).toContain(goodId)
      const buyers = buyersOf(goodId)
      expect(buyers).toContain('acapulco')
      expect(buyers.some((port) => PORTS[port].region === 'europe')).toBe(true)
      for (const port of buyers) expect(tradedGoods(port)).toContain(goodId)
    }
    expect(buyersOf('silk')).toContain('nagasaki')
    expect(BIG_MARKETS).toEqual(expect.arrayContaining(['macao', 'manila']))
  })

  it('runs on silver: Japan mines it, China and the spice ports take it', () => {
    expect(PORTS.nagasaki.produces).toContain('silver')
    expect(PORTS.acapulco.produces).toContain('silver')
    for (const port of ['macao', 'manila', 'malacca', 'bantam'] as const)
      expect(PORTS[port].consumes).toContain('silver')
    // Japanese silver is at home in the East; Mexican silver is three hops from Manila's Spanish market.
    expect(hopsFromHome('macao', 'silver')).toBe(0)
    expect(hopsFromHome('acapulco', 'silk')).toBe(3)
    expect(hopsFromHome('lisbon', 'porcelain')).toBe(4)
    expect(hopsFromHome('bantam', 'spices')).toBe(0)
    expect(hopsFromHome('ambon', 'fineSpices')).toBe(0)
  })

  it('asks a licence in the Iberian forts, not in Banten or Japan', () => {
    for (const portId of ['malacca', 'ambon', 'macao', 'manila', 'acapulco'] as const) {
      expect(isColonialPort(portId)).toBe(true)
      expect(tradeRightHere(inPort(portId), portId)).toBe('smuggling')
    }
    expect(PORT_STATE.bantam).toBe('banten')
    expect(PORT_STATE.nagasaki).toBe('japan')
    expect(tradeRightHere(inPort('bantam'), 'bantam')).toBe('open')
    expect(tradeRightHere(inPort('nagasaki'), 'nagasaki')).toBe('open')
  })

  it('never starts a new game there', () => {
    for (const portId of NEW_PORTS) expect(START_PORTS).not.toContain(portId)
  })
})

describe('the Pacific across the chart edge', () => {
  it('measures longitude the short way round', () => {
    expect(wrapLongitude(350)).toBe(-10)
    expect(wrapLongitude(-350)).toBe(10)
    expect(wrapLongitude(180)).toBe(180)
    expect(onChart({ lat: 20, lon: 190 })).toEqual({ lat: 20, lon: -170 })
    expect(distanceBetween({ lat: 0, lon: 179 }, { lat: 0, lon: -179 })).toBeCloseTo(120, 5)
  })

  it('joins the world grid across 180°', () => {
    const grid = worldSeaGrid()
    expect(grid.wraps).toBe(true)
    const east = cellAt(grid, { lat: 20.1, lon: 179.9 })
    const west = cellAt(grid, { lat: 20.1, lon: -179.9 })
    expect(east).toBeDefined()
    expect(west).toBeDefined()
    expect(neighbourCells(grid, east ?? 0)).toContain(west)
  })

  it('sails Manila to Acapulco straight across the Pacific, not round the world', () => {
    const path = findSeaPath(PORT_POSITIONS.manila, PORT_POSITIONS.acapulco)
    expect(path).toBeDefined()
    if (!path) return
    expect(path.distance).toBeGreaterThan(7000)
    expect(path.distance).toBeLessThan(9500)
    // The turns run on past 180° without a jump.
    for (let i = 1; i < path.points.length; i++)
      expect(Math.abs((path.points[i]?.lon ?? 0) - (path.points[i - 1]?.lon ?? 0))).toBeLessThan(180)
    expect(path.points[0]).toEqual(PORT_POSITIONS.manila)
    expect(onChart(path.points.at(-1) ?? PORT_POSITIONS.manila).lon).toBeCloseTo(PORT_POSITIONS.acapulco.lon, 9)
    // A ship halfway across stands on the chart, in the eastern Pacific half or the western.
    const halfway = fixAlong(path, path.distance / 2).at
    expect(halfway.lon).toBeGreaterThanOrEqual(-180)
    expect(halfway.lon).toBeLessThan(180)
    expect(fixAlong(path, path.distance).at.lon).toBeCloseTo(PORT_POSITIONS.acapulco.lon, 9)
    for (const point of stretchOf(path, 0, path.distance)) expect(Math.abs(point.lon)).toBeLessThanOrEqual(180)
  })

  it('and Acapulco back to Manila the same way', () => {
    const path = findSeaPath(PORT_POSITIONS.acapulco, PORT_POSITIONS.manila)
    expect(path?.distance).toBeLessThan(9500)
  })

  it('draws a course past the edge a second time on the other side', () => {
    expect(chartShift(MAP_WIDTH + 5)).toBe(-MAP_WIDTH)
    expect(chartShift(-5)).toBe(MAP_WIDTH)
    expect(chartShift(100)).toBe(0)
    expect(chartCopies([{ x: 100, y: 0 }])).toEqual([0])
    expect(chartCopies([{ x: MAP_WIDTH - 10, y: 0 }, { x: MAP_WIDTH + 10, y: 0 }])).toEqual([0, -MAP_WIDTH])
  })
})

describe('saves from before the Far East', () => {
  it('get its ports, yards, towns and goods, keeping everything old', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const game = createGame(1)
    const strip = <T extends object>(table: T): Partial<T> =>
      Object.fromEntries(
        Object.entries(table).filter(([key]) => !(NEW_PORTS as readonly string[]).includes(key)),
      ) as Partial<T>
    const oldGoods = (stocks: object) =>
      Object.fromEntries(
        Object.entries(stocks).filter(([good]) => !(NEW_GOODS as readonly string[]).includes(good)),
      )
    const market = Object.fromEntries(
      Object.entries(strip(game.market)).map(([port, stocks]) => [
        port,
        { ...oldGoods(stocks), wine: port === 'genoa' ? 777 : stocks.wine },
      ]),
    )
    const old = {
      ...game,
      version: 28,
      market,
      yards: strip(game.yards),
      towns: strip(game.towns ?? {}),
      player: { ...game.player, cargo: oldGoods(game.player.cargo) },
    }
    storage.setItem(SAVE_KEY, JSON.stringify(old))
    const loaded = loadGame(storage)
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    // Kept, then thinned with every market at version 31.
    expect(loaded?.market.genoa.wine).toBeCloseTo(777 * MARKET_SCALE)
    expect(loaded?.market.macao.silk).toBe(game.market.macao.silk)
    expect(loaded?.market.lisbon.porcelain).toBe(game.market.lisbon.porcelain)
    expect(loaded?.player.cargo.silk.quantity).toBe(0)
    expect(loaded?.yards.manila).toEqual(game.yards.manila)
    expect(loaded?.towns?.nagasaki).toEqual(game.towns?.nagasaki)
  })
})

describe('the table of sea miles between ports', () => {
  it('has every pair of ports, as long as the search finds', () => {
    for (const [i, from] of PORT_IDS.entries())
      for (const to of PORT_IDS.slice(i + 1)) expect(seaMiles(from, to)).toBeGreaterThan(0)
    for (const [from, to] of [['lisbon', 'macao'], ['acapulco', 'manila'], ['genoa', 'venice']] as const) {
      const [a = from, b = to] = [from, to].sort() as PortId[]
      const searched = findSeaPath(PORT_POSITIONS[a], PORT_POSITIONS[b])?.distance ?? 0
      expect(PORT_MILES[`${a}>${b}`]).toBeCloseTo(searched, 0)
    }
  }, 30_000)
})
