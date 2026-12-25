import { describe, expect, it } from 'vitest'
import { SUPPLY_BREAD_DAYS } from '../src/data/convoys.ts'
import type { GoodId } from '../src/data/goods.ts'
import { BUILDINGS, ISLAND_POSITION } from '../src/data/island.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import type { ShipTypeId } from '../src/data/ships.ts'
import {
  convoyLoad,
  setConvoyOrder,
  setConvoyRoute,
  simpleRoute,
  type Convoy,
} from '../src/engine/convoys.ts'
import { captainAt } from '../src/engine/fleetCaptains.ts'
import { createIsland, dailyGrain, grainRoom, type Island } from '../src/engine/island.ts'
import { deliver, isWorthTheTrip, suppliesWanted } from '../src/engine/islandSupplies.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { createTown, createVillage, secrecyOf } from '../src/engine/village.ts'
import { createGame, passDay, setConvoySupplyFor, type GameState } from '../src/state/game.ts'
import { islandTasks, isComing } from '../src/state/islandTask.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const built = { given: {}, builtOn: 5 }

const village = (change: Partial<Island> = {}, people = 150): Island => ({
  ...createIsland(),
  landedOn: 1,
  visitedOn: 1,
  grain: 5,
  sites: { well: built, store: built, garden: built },
  winter: { endedOn: 91, hungryDays: 0 },
  village: {
    ...createVillage('Дзвін', 92, people),
    sites: { market: built, tavern: built, workshop: built },
  },
  ...change,
})

const town = (change: Partial<Island> = {}, people = 500): Island => {
  const base = village(change, people)
  return base.village
    ? { ...base, village: { ...base.village, town: createTown(100, 'stay') } }
    : base
}

const ship = (type: ShipTypeId = 'fluyt', change: Partial<Convoy> = {}): Convoy => ({
  id: 'c1',
  name: 'Чайка',
  ship: { ...createShip(type), cannons: 0 },
  captain: captainAt('Нуну Велью', 9, 'sailor'),
  sailors: 12,
  cargo: {},
  at: PORT_POSITIONS.lisbon,
  port: 'lisbon',
  restDays: 0,
  next: 0,
  unpaid: 0,
  log: [],
  earned: 0,
  since: 1,
  quietUntil: 1e9,
  ...change,
})

const game = (island: Island | undefined, convoys: Convoy[] = [ship()]): GameState => {
  const { island: _, ...start } = createGame(5, { startPort: 'antwerp' })
  return {
    ...start,
    day: 120,
    quietUntil: 1e9,
    player: { ...start.player, gold: 60_000 },
    convoys,
    ...(island && { island }),
  }
}

const supplying = (island: Island, convoy = ship()): GameState =>
  setConvoySupplyFor(game(island, [convoy]), 'c1', 'lisbon')

const pass = (state: GameState, days: number): GameState =>
  Array.from({ length: days }).reduce<GameState>((now) => passDay(now).state, state)

/** Days pass until it happens; fails if it never does. */
const until = (state: GameState, isDone: (now: GameState) => boolean, limit = 80): GameState => {
  let now = state
  for (let i = 0; i < limit; i++) {
    if (isDone(now)) return now
    now = passDay(now).state
  }
  throw new Error('it never happened')
}

const convoyOf = ({ convoys }: GameState): Convoy => {
  const convoy = convoys?.[0]
  if (!convoy) throw new Error('no ship')
  return convoy
}

const lot = (quantity: number, averageCost = 5) => ({ quantity, averageCost })

describe('what the island lacks', () => {
  it('asks for bread for a month first, then building goods, then bread to the brim', () => {
    const island = town({ grain: 0 })
    const wanted = suppliesWanted(island, 0)
    expect(wanted[0]).toEqual({
      goodId: 'grain',
      units: Math.ceil(dailyGrain(island) * SUPPLY_BREAD_DAYS),
    })
    expect(wanted[1]).toEqual({ goodId: 'wood', units: 60 })
    expect(wanted.at(-1)?.goodId).toBe('grain')
    const grain = wanted.filter(({ goodId }) => goodId === 'grain')
    expect(grain.reduce((sum, { units }) => sum + units, 0)).toBe(grainRoom(island))
  })

  it('counts the bread eaten on the way, and what other ships bring', () => {
    const island = village({ grain: 60 })
    const units = (days: number, coming = 0): number =>
      suppliesWanted(island, days, { grain: lot(coming) }).reduce(
        (sum, each) => sum + each.units,
        0,
      )
    expect(units(20)).toBeGreaterThan(units(0))
    expect(units(20, 30)).toBe(units(20) - 30)
  })

  it('is not worth a trip for a handful, unless bread runs short or it finishes a building', () => {
    const full = town({ grain: 170 })
    expect(isWorthTheTrip(full, { grain: lot(9) }, 260, 3)).toBe(false)
    expect(isWorthTheTrip(full, { wood: lot(20) }, 260, 3)).toBe(false)
    const hospital = Object.fromEntries(
      BUILDINGS.hospital.needs.map(({ goodId, units }) => [goodId, lot(units)]),
    )
    expect(isWorthTheTrip(full, hospital, 260, 3)).toBe(true)
    expect(isWorthTheTrip(town({ grain: 20 }), { grain: lot(9) }, 260, 3)).toBe(true)
    expect(isWorthTheTrip(town({ grain: 20 }), { silk: lot(200) }, 260, 3)).toBe(false)
  })
})

describe('unloading on the island', () => {
  it('fills the store and the sites, and leaves the rest aboard', () => {
    const cargo = { grain: lot(400), wood: lot(500), silk: lot(3) }
    const { island, cargo: left, given } = deliver(town({ grain: 0 }), cargo, 130)
    expect(island.grain).toBe(grainRoom(island))
    expect(left.grain?.quantity).toBe(400 - grainRoom(island))
    expect(left.silk?.quantity).toBe(3)
    const wood = 60 + 120 + 80
    expect(given.find(({ goodId }) => goodId === 'wood')).toEqual({
      goodId: 'wood',
      units: wood,
      ducats: wood * 5,
    })
    expect(left.wood?.quantity).toBe(500 - wood)
  })

  it('is one more story for the taverns, once there is a town', () => {
    const before = town()
    const { island } = deliver(before, { grain: lot(10) }, 130)
    const levelOf = (each: Island): number | undefined =>
      each.village && secrecyOf(each.village)?.level
    expect(levelOf(island)).toBe((levelOf(before) ?? 0) - 1)
    expect(levelOf(deliver(before, { silk: lot(10) }, 130).island)).toBe(levelOf(before))
  })
})

describe('the supply run', () => {
  it('needs a village and a captain', () => {
    const camp = game({ ...createIsland(), landedOn: 1 })
    expect(setConvoySupplyFor(camp, 'c1', 'lisbon')).toBe(camp)
    const { captain: _, ...idle } = ship()
    expect(
      convoyOf(setConvoySupplyFor(game(village(), [idle]), 'c1', 'lisbon')).supply,
    ).toBeUndefined()
  })

  it('buys, sails, unloads and comes back for more', () => {
    const start = supplying(village())
    const laden = until(start, (now) => convoyOf(now).supply?.leg === 'island')
    expect(laden.player.gold).toBeLessThan(start.player.gold)
    expect(convoyOf(laden).cargo.grain?.quantity).toBeGreaterThan(0)

    let landed = laden
    let deliveries
    while (!deliveries) {
      const outcome = passDay(landed)
      landed = outcome.state
      deliveries = outcome.convoyDeliveries
      if (landed.day > 200) throw new Error('never landed')
    }
    expect(deliveries[0]?.given[0]?.goodId).toBe('grain')
    expect(landed.island?.grain).toBeGreaterThan(50)
    expect(convoyOf(landed)).toMatchObject({ at: ISLAND_POSITION, supply: { leg: 'port' } })
    expect(convoyOf(landed).port).toBeUndefined()
    expect(convoyOf(landed).log.at(-1)?.profit).toBeLessThan(0)

    const back = until(landed, (now) => convoyOf(now).port === 'lisbon')
    expect(convoyOf(back).course).toBeUndefined()
  })

  it('keeps a full town fed for half a year without the captain', () => {
    const start = supplying(town({ grain: 60 }))
    const later = pass(start, 180)
    expect(later.island?.hungryDays).toBe(0)
  })

  it('brings goods for the buildings, never a request', () => {
    const later = pass(supplying(town({ grain: 170 })), 120)
    const sites = later.island?.village?.town?.sites
    expect(sites?.hospital.builtOn).toBeDefined()
    expect(sites?.shipyard.builtOn).toBeDefined()
    expect(later.island?.village?.requests).toEqual([])
  })

  it('lies in port and buys nothing while the island has enough', () => {
    const quiet = village({ grain: 110 })
    const start = supplying(quiet)
    const next = passDay(start).state
    expect(convoyOf(next)).toMatchObject({ port: 'lisbon', cargo: {}, log: [] })
  })

  it('takes from the own warehouse before the market, and only what is asked for', () => {
    const start = supplying(village())
    const store = Object.fromEntries(
      Object.entries(start.player.cargo).map(([goodId]) => [goodId, lot(0, 0)]),
    ) as Record<GoodId, { quantity: number; averageCost: number }>
    const stored: GameState = {
      ...start,
      estate: {
        ...start.estate,
        warehouses: { ...start.estate.warehouses, lisbon: { ...store, grain: lot(500, 3) } },
      },
    }
    const next = passDay(stored).state
    const entry = convoyOf(next).log.at(-1)
    expect(entry?.loaded?.[0]?.goodId).toBe('grain')
    expect(entry?.bought).toEqual([])
    const left = next.estate.warehouses.lisbon?.grain.quantity ?? 0
    expect(left).toBe(500 - convoyLoad(convoyOf(next).cargo))
    expect(left).toBeGreaterThan(300)
  })

  it('sells what the island has no use for', () => {
    const next = passDay(
      supplying(village(), ship('fluyt', { cargo: { silk: lot(40, 90) } })),
    ).state
    expect(convoyOf(next).cargo.silk?.quantity).toBe(0)
    expect(convoyOf(next).log.at(-1)?.sold[0]?.goodId).toBe('silk')
  })

  it('does not bring twice what another ship already carries', () => {
    const island = town({ grain: 170 })
    const other = ship('fluyt', {
      id: 'c2',
      cargo: { wood: lot(260), glass: lot(30), brandy: lot(15), cloth: lot(30), oliveOil: lot(10) },
      supply: { port: 'lisbon', leg: 'island' },
    })
    const both = setConvoySupplyFor(game(island, [ship(), other]), 'c1', 'lisbon')
    expect(convoyOf(passDay(both).state).cargo).toEqual({})
  })

  it('never spends more than there is', () => {
    const start = supplying(village())
    const poor = { ...start, player: { ...start.player, gold: 200 } }
    let now = poor
    for (let i = 0; i < 60; i++) {
      now = passDay(now).state
      expect(now.player.gold).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('changing her orders', () => {
  const lying = (): GameState =>
    until(supplying(village()), (now) => {
      const { port, course, supply } = convoyOf(now)
      return !port && !course && supply?.leg === 'port'
    })

  it('brings a ship lying off the island back to port when the run is called off', () => {
    const state = lying()
    const off = { ...state, convoys: setConvoyRoute(state.convoys, 'c1', undefined) }
    expect(convoyOf(off).supply).toBeUndefined()
    const back = until(off, (now) => convoyOf(now).port === 'lisbon')
    expect(convoyOf(back).order).toBeUndefined()
  })

  it('takes a route or an order instead of the run', () => {
    const state = lying()
    const routed = setConvoyRoute(state.convoys, 'c1', simpleRoute('lisbon', 'madeira'))
    expect(routed[0]).not.toHaveProperty('supply')
    until({ ...state, convoys: routed }, (now) => convoyOf(now).port === 'lisbon')
    const ordered = setConvoyOrder(state.convoys, 'c1', { kind: 'recall', port: 'madeira' })
    expect(ordered[0]).not.toHaveProperty('supply')
    until({ ...state, convoys: ordered }, (now) => convoyOf(now).port === 'madeira')
  })

  it('brings the cargo to the island first when only the port is changed', () => {
    const laden = until(supplying(village()), (now) => !!convoyOf(now).course)
    const moved = convoyOf(setConvoySupplyFor(laden, 'c1', 'madeira'))
    expect(moved.supply).toEqual({ port: 'madeira', leg: 'island' })
    expect(moved.course).toBeDefined()
  })
})

describe('the tasks on the map', () => {
  it('do not ask for bread that is on its way', () => {
    const laden = until(supplying(village()), (now) => !!convoyOf(now).course)
    const [first, ...rest] = islandTasks(laden)
    expect(first.kind).not.toBe('bread')
    const bread = rest.find(({ kind }) => kind === 'bread')
    expect(bread && isComing(bread)).toBe(true)
  })

  it('ask for bread that runs out, whoever is meant to bring it', () => {
    const [first] = islandTasks(supplying(village()))
    expect(first.kind).toBe('bread')
  })
})

describe('the save', () => {
  const store = () => {
    const kept = new Map<string, string>()
    return {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    }
  }

  it('keeps the run', () => {
    const laden = until(supplying(village()), (now) => !!convoyOf(now).course)
    const kept = store()
    saveGame(kept, laden)
    const loaded = loadGame(kept)
    expect(loaded && convoyOf(loaded).supply).toEqual({ port: 'lisbon', leg: 'island' })
  })

  it('refuses a run to nowhere', () => {
    const state = supplying(village())
    const kept = store()
    const broken = { ...convoyOf(state), supply: { port: 'atlantis', leg: 'island' } }
    saveGame(kept, { ...state, convoys: [broken as unknown as Convoy] })
    expect(loadGame(kept)).toBeUndefined()
  })
})
