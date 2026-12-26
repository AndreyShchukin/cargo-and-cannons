import { FREE_CITY_LEVEL, FREE_CITY_PEOPLE } from '../src/data/freeCity.ts'
import { FREE_PORT_LEVEL, FREE_PORT_PEOPLE } from '../src/data/freePort.ts'
import { describe, expect, it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import { BUILDING_IDS, ISLAND_POSITION, VILLAGE_BUILDING_IDS } from '../src/data/island.ts'
import { goodRole } from '../src/data/ports.ts'
import { TOWN_LEVEL } from '../src/data/town.ts'
import { VILLAGE_LEVEL, VILLAGE_PEOPLE } from '../src/data/village.ts'
import { xpForLevel } from '../src/engine/career.ts'
import { advanceIsland, createIsland, type Island } from '../src/engine/island.ts'
import { addToLot } from '../src/engine/trade.ts'
import { createTown, createVillage, withDawn, type Village } from '../src/engine/village.ts'
import { raiseFlag } from '../src/state/endings.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { islandTasks, isAboard, sellersOf } from '../src/state/islandTask.ts'

const built = { given: {}, builtOn: 5 }

const game = (island: Island | undefined, level = 1): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  const { island: _, ...rest } = start
  const career = { ...start.career, xp: xpForLevel(level) }
  return { ...rest, day: 60, career, ...(island && { island }) }
}

const withCargo = (state: GameState, goodId: GoodId, units: number): GameState => ({
  ...state,
  player: {
    ...state.player,
    cargo: { ...state.player.cargo, [goodId]: addToLot(state.player.cargo[goodId], units, 0) },
  },
})

const camp = (change: Partial<Island> = {}): Island => ({
  ...createIsland(),
  landedOn: 10,
  visitedOn: 10,
  grain: 30,
  ...change,
})

const campDone = (change: Partial<Island> = {}): Island =>
  camp({
    sites: { well: built, store: built, garden: built },
    winter: { endedOn: 55, hungryDays: 0 },
    ...change,
  })

const village = (change: Partial<Village> = {}): Island =>
  campDone({ village: { ...createVillage('Дзвін', 50, 60), ...change }, grain: 110 })

const kinds = (state: GameState): string[] => islandTasks(state).map(({ kind }) => kind)

describe('the first task', () => {
  it('is the letter while the island is not on the chart', () => {
    expect(kinds(game(undefined))).toEqual(['letter'])
  })

  it('is the return with wood for the well and grain, before the first landing', () => {
    const [task] = islandTasks(game(createIsland()))
    expect(task).toEqual({
      kind: 'return',
      loads: [
        { goodId: 'wood', units: 20, aboard: 0 },
        { goodId: 'grain', units: 10, aboard: 0 },
      ],
    })
  })

  it('is bread when it runs low, and only then', () => {
    expect(kinds(game(camp({ grain: 9 })))[0]).toBe('bread')
    expect(kinds(game(camp({ grain: 12 })))[0]).toBe('build')
    expect(kinds(game(camp({ grain: 30 })))).not.toContain('bread')
  })

  it('is the building whose goods are all aboard', () => {
    const island = camp({ sites: { ...createIsland().sites, store: { given: { wood: 25 } } } })
    const [task] = islandTasks(withCargo(game(island), 'wood', 15))
    expect(task).toMatchObject({ kind: 'build', building: 'store' })
    expect(isAboard(task)).toBe(true)
  })

  it('goes from winter to a level to founding the village', () => {
    const { winter: _, ...cold } = campDone()
    expect(kinds(game({ ...cold, grain: 60 }))).toEqual(['winter', 'level'])
    expect(kinds(game(campDone({ grain: 60 })))).toEqual(['level'])
    expect(kinds(game(campDone({ grain: 60 }), VILLAGE_LEVEL))[0]).toBe('village')
  })

  it('names the strangers’ boat in the village before the buildings', () => {
    expect(kinds(game(village({ foundedOn: 20 })))[0]).toBe('boat')
    expect(kinds(game(village({ foundedOn: 50 })))[0]).toBe('build')
  })

  it('goes from the village’s goals to a level to the small town', () => {
    const sites = Object.fromEntries(
      VILLAGE_BUILDING_IDS.map((id) => [id, built]),
    ) as Village['sites']
    const grown = village({
      sites,
      people: VILLAGE_PEOPLE,
      requests: [51, 52, 59],
    })
    expect(kinds(game(grown))).toEqual(['level'])
    expect(kinds(game(grown, TOWN_LEVEL))[0]).toBe('town')
    const town = {
      ...createTown(55),
      sites: { hospital: built, shipyard: built, lighthouse: built },
    }
    const finished = village({ sites, people: 500, requests: [59], town })
    expect(kinds(game({ ...finished, grain: 180 }, TOWN_LEVEL))).toEqual([
      'lamp',
      'level',
      'pieter',
    ])
    const lit = {
      ...town,
      secrecy: { level: 90, log: [], lamp: { state: 'lit', since: 56 } },
    } as const
    const decided = village({ sites, people: 500, requests: [59], town: lit })
    expect(kinds(game({ ...decided, grain: 180 }, TOWN_LEVEL))).toEqual(['level', 'pieter'])
    const helped = {
      ...lit,
      raiders: { calmUntil: 0, pieter: { day: 60, state: 'repaid' } },
    } as const
    const quiet = village({ sites, people: 500, requests: [59], town: helped })
    expect(kinds(game({ ...quiet, grain: 180 }, TOWN_LEVEL))).toEqual(['level'])
    expect(kinds(game({ ...quiet, grain: 180 }, FREE_PORT_LEVEL))).toEqual(['port'])
    const port = {
      ...helped,
      port: { foundedOn: 58, sites: { school: built, bank: built, fort: built } },
    }
    const full = village({ sites, people: FREE_PORT_PEOPLE, requests: [59], town: port })
    expect(kinds(game({ ...full, grain: 330 }, FREE_PORT_LEVEL))).toEqual(['level', 'quarter'])
    const everywhere = <T>(value: T) => ({
      belfry: value,
      bakery: value,
      pilot: value,
      dock: value,
      founder: value,
    })
    const quarter = {
      sites: everywhere(built),
      finds: everywhere(58),
      pages: everywhere(58),
      read: everywhere(59),
    }
    const explored = { ...port, port: { ...port.port, quarter } }
    const all = village({ sites, people: FREE_PORT_PEOPLE, requests: [59], town: explored })
    expect(kinds(game({ ...all, grain: 330 }, FREE_PORT_LEVEL))).toEqual(['level'])
    expect(kinds(game({ ...all, grain: 330 }, FREE_CITY_LEVEL))).toEqual(['city'])
    const city = {
      ...explored,
      port: {
        ...explored.port,
        city: {
          foundedOn: 59,
          sites: { hall: built, mint: built, guardship: built },
          letters: {
            england: { writtenOn: 59, sealedOn: 60 },
            france: { writtenOn: 59, sealedOn: 60 },
            venice: { writtenOn: 59, sealedOn: 60 },
          },
        },
      },
    }
    const free = village({ sites, people: FREE_CITY_PEOPLE, requests: [59], town: city })
    expect(kinds(game({ ...free, grain: 450 }, FREE_CITY_LEVEL))).toEqual(['bell'])
    const dawn = withDawn(free.village ?? createVillage('Дзвін', 1, 1), { day: 60, way: 'seals' })
    const ashore = game({ ...free, village: dawn, grain: 450 }, FREE_CITY_LEVEL)
    expect(kinds(ashore)).toEqual(['flag'])
    const there: GameState = { ...ashore, location: { kind: 'sea', at: ISLAND_POSITION } }
    expect(kinds(raiseFlag(there, 'free'))).not.toContain('flag')
  })

  it('is always there, on every day of an island left alone', () => {
    let island = camp()
    for (let day = 11; day < 200; day++) {
      island = advanceIsland(island, day)
      expect(islandTasks({ ...game(island), day })[0]).toBeDefined()
    }
  })

  it('lists every building of the camp still to be raised', () => {
    const builds = islandTasks(game(camp())).filter(({ kind }) => kind === 'build')
    expect(builds).toHaveLength(BUILDING_IDS.length)
  })
})

describe('sellersOf', () => {
  it('begins with the port the ship is in and names a maker', () => {
    const sellers = sellersOf(game(camp()), 'grain')
    expect(sellers[0]?.portId).toBe('lisbon')
    expect(sellers.some(({ isCheap }) => isCheap)).toBe(true)
  })

  it('names a port for every good the island can ask for, from the island too', () => {
    const state: GameState = {
      ...game(camp()),
      location: { kind: 'sea', at: ISLAND_POSITION },
    }
    const goods: GoodId[] = [
      ...(['wood', 'grain', 'salt', 'cloth', 'glass', 'brandy'] as const),
      ...(['oliveOil', 'fish', 'wine', 'sugar', 'soap'] as const),
    ]
    for (const goodId of goods) {
      const sellers = sellersOf(state, goodId)
      expect(sellers.length, goodId).toBeGreaterThan(0)
      for (const { portId } of sellers) expect(goodRole(portId, goodId)).not.toBe('consumes')
    }
  })
})
