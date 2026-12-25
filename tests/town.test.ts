import { describe, expect, it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import { BUILDINGS, ISLAND_POSITION, TOWN_BUILDING_IDS } from '../src/data/island.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  TOWN_GRAIN_ROOM,
  TOWN_LEVEL,
  TOWN_PEOPLE,
  TOWN_REQUESTS,
  TOWN_SETTLERS_SIZE,
} from '../src/data/town.ts'
import { REQUESTS, VILLAGE_PEOPLE } from '../src/data/village.ts'
import { xpForLevel } from '../src/engine/career.ts'
import {
  ageOf,
  buildingsNow,
  dailyGrain,
  grainRoom,
  isBuilt,
  journalOf,
  type Island,
} from '../src/engine/island.ts'
import { settlersIn } from '../src/engine/settlers.ts'
import { repairCost } from '../src/engine/shipyard.ts'
import { addToLot } from '../src/engine/trade.ts'
import {
  createVillage,
  goalsMet,
  goalsOf,
  requestNow,
  type Village,
} from '../src/engine/village.ts'
import { advanceDay, createGame, type GameState } from '../src/state/game.ts'
import { giveToBuilding, letterHere, readLetter } from '../src/state/island.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import {
  buyHospitalChests,
  canFoundTown,
  chestsFromHospital,
  foundTown,
  repairInTown,
  settlersHere,
} from '../src/state/village.ts'

const built = (day: number) => ({ given: {}, builtOn: day })

/** A captain ashore in a village that has all it needs. */
const grown = (level = TOWN_LEVEL): GameState => {
  const game = { ...createGame(5, { startPort: 'madeira' }), quietUntil: 1e9 }
  const village: Village = {
    ...createVillage('Дзвін', 100, VILLAGE_PEOPLE),
    sites: { market: built(120), tavern: built(130), workshop: built(140) },
    requests: [110, 130, 150],
    boat: { day: 130, choice: 'oath' },
  }
  const island: Island = {
    ...(game.island as Island),
    landedOn: 3,
    visitedOn: 200,
    grain: 100,
    sites: { well: built(9), store: built(30), garden: built(52) },
    winter: { endedOn: 93, hungryDays: 2 },
    village,
  }
  return {
    ...game,
    day: 200,
    location: { kind: 'sea', at: ISLAND_POSITION },
    career: { ...game.career, xp: xpForLevel(level) },
    player: { ...game.player, gold: 50_000 },
    island,
  }
}

const islandOf = (state: GameState): Island => state.island as Island
const villageOf = (state: GameState): Village => islandOf(state).village as Village

const withVillage = (state: GameState, changes: Partial<Village>): GameState => ({
  ...state,
  island: { ...islandOf(state), village: { ...villageOf(state), ...changes } },
})

/** The small town with everything in it built. */
const finished = (): GameState => {
  const state = foundTown(grown())
  return withVillage(state, {
    town: {
      foundedOn: 200,
      sites: { hospital: built(200), shipyard: built(200), lighthouse: built(200) },
    },
  })
}

const withCargo = (state: GameState, goodId: GoodId, units: number): GameState => ({
  ...state,
  player: {
    ...state.player,
    cargo: {
      ...state.player.cargo,
      [goodId]: addToLot(state.player.cargo[goodId], units, units * 5),
    },
  },
})

const memory = (): Storage => {
  const kept = new Map<string, string>()
  return {
    get length() {
      return kept.size
    },
    clear: () => kept.clear(),
    getItem: (key) => kept.get(key) ?? null,
    key: (index) => [...kept.keys()][index] ?? null,
    removeItem: (key) => void kept.delete(key),
    setItem: (key, value) => void kept.set(key, value),
  }
}

describe('becoming a small town', () => {
  it('needs the goals of the village and a captain people have heard of', () => {
    expect(canFoundTown(grown())).toBe(true)
    expect(canFoundTown(grown(TOWN_LEVEL - 1))).toBe(false)
    expect(canFoundTown(withVillage(grown(), { people: VILLAGE_PEOPLE - 1 }))).toBe(false)
    expect(canFoundTown(finished())).toBe(false)
  })

  it('is done on the island, keeps what stands and is written in the journal', () => {
    const away: GameState = { ...grown(), location: { kind: 'port', portId: 'madeira' } }
    expect(foundTown(away)).toBe(away)
    const state = foundTown(grown())
    expect(ageOf(islandOf(state))).toBe(2)
    expect(villageOf(state).people).toBe(VILLAGE_PEOPLE)
    expect(isBuilt(islandOf(state), 'market')).toBe(true)
    expect(buildingsNow(islandOf(state))).toEqual(TOWN_BUILDING_IDS)
    expect(state.career.xp).toBeGreaterThan(grown().career.xp)
    expect(journalOf(islandOf(state)).some(({ kind }) => kind === 'town')).toBe(true)
  })

  it('is announced by one letter in port', () => {
    const inPort: GameState = { ...grown(), location: { kind: 'port', portId: 'madeira' } }
    expect(letterHere(inPort)).toBe('town')
    expect(letterHere(readLetter(inPort))).toBeUndefined()
  })
})

describe('people and bread', () => {
  it('a full town eats two units a day and keeps ninety days of it', () => {
    const island = islandOf(withVillage(finished(), { people: TOWN_PEOPLE }))
    expect(dailyGrain(island)).toBeCloseTo(2)
    expect(grainRoom(island)).toBe(TOWN_GRAIN_ROOM)
    expect(grainRoom(island) / dailyGrain(island)).toBeCloseTo(90)
  })

  it('settlers come in bigger groups while there are homes', () => {
    const state = finished()
    const portId = PORT_IDS.find((id) => settlersIn(id, state.day))
    if (!portId) throw new Error('nobody waits anywhere')
    const inPort: GameState = { ...state, location: { kind: 'port', portId } }
    const count = settlersHere(inPort)?.count ?? 0
    expect(count).toBeGreaterThanOrEqual(TOWN_SETTLERS_SIZE.min)
    expect(count).toBeLessThanOrEqual(TOWN_SETTLERS_SIZE.max)
    expect(settlersHere(withVillage(inPort, { people: TOWN_PEOPLE }))).toBeUndefined()
  })
})

describe('buildings of the town', () => {
  it('rise from goods over some days, and stand still without bread', () => {
    const stocked = BUILDINGS.hospital.needs.reduce(
      (state, { goodId, units }) => withCargo(state, goodId, units),
      foundTown(grown()),
    )
    const begun = giveToBuilding(stocked, 'hospital')
    const run = (from: GameState): Island => {
      let state = from
      for (let i = 0; i < BUILDINGS.hospital.days; i++) state = advanceDay(state)
      return islandOf(state)
    }
    expect(isBuilt(run(begun), 'hospital')).toBe(true)
    const hungry = { ...begun, island: { ...islandOf(begun), grain: 0 } }
    expect(isBuilt(run(hungry), 'hospital')).toBe(false)
  })

  it('the hospital fills the medicine chest', () => {
    const state = finished()
    const bought = buyHospitalChests(state)
    expect(bought.player.gold).toBeLessThan(state.player.gold)
    expect(chestsFromHospital(bought)).toBe(0)
    const bare = foundTown(grown())
    expect(buyHospitalChests(bare)).toBe(bare)
  })

  it('the shipyard mends the whole hull for half the price', () => {
    const start = finished()
    const state = { ...start, ship: { ...start.ship, hull: 5 } }
    const mended = repairInTown(state)
    expect(mended.ship.hull).toBe(SHIP_TYPES[state.ship.type].hull)
    expect(state.player.gold - mended.player.gold).toBe(repairCost(state.ship, 0.5))
    expect(repairInTown(mended)).toBe(mended)
  })
})

describe('the council of the town', () => {
  it('goes on with what the village left unasked, then asks for its own', () => {
    const village = villageOf(finished())
    expect(requestNow(village, 300)).toEqual(REQUESTS[3])
    expect(requestNow({ ...village, requests: [1, 2, 3, 4, 5] }, 300)).toEqual(TOWN_REQUESTS[0])
    const all = [...REQUESTS, ...TOWN_REQUESTS].map((_, day) => day)
    expect(requestNow({ ...village, requests: all }, 300)).toBeUndefined()
  })

  it('counts what a port needs', () => {
    expect(goalsOf(villageOf(finished()))).toHaveLength(2)
    expect(goalsMet(villageOf(finished()))).toBe(1)
    expect(goalsMet(villageOf(withVillage(finished(), { people: TOWN_PEOPLE })))).toBe(2)
  })
})

describe('the save', () => {
  it('keeps the town', () => {
    const storage = memory()
    saveGame(storage, finished())
    expect(loadGame(storage)?.island?.village).toEqual(villageOf(finished()))
  })

  it('drops a damaged town but keeps the village', () => {
    const storage = memory()
    saveGame(storage, withVillage(finished(), { town: { foundedOn: 1 } as never }))
    const village = loadGame(storage)?.island?.village
    expect(village?.town).toBeUndefined()
    expect(village?.people).toBe(VILLAGE_PEOPLE)
  })
})
