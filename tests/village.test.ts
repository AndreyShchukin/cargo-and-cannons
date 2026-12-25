import { describe, expect, it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import { ISLAND_POSITION } from '../src/data/island.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  BOAT_CREW,
  BOAT_DAY,
  BOAT_FISH,
  BOAT_SILVER,
  MARKET_DAYS,
  MARKET_ROOM,
  REQUEST_PAUSE_DAYS,
  REQUESTS,
  SETTLERS_SIZE,
  TAVERN_SAILORS,
  TAVERN_SAILORS_DAYS,
  TOWN_NAME_LENGTH,
  VILLAGE_LEVEL,
  VILLAGE_PEOPLE,
} from '../src/data/village.ts'
import { levelOf, xpForLevel } from '../src/engine/career.ts'
import { dailyGrain, isBuilt, peopleOf, type Island } from '../src/engine/island.ts'
import { settlersIn } from '../src/engine/settlers.ts'
import { addToLot, cargoLoad } from '../src/engine/trade.ts'
import {
  CATCH_PRICE,
  goalsMet,
  stallRoom,
  tidyName,
  villagePrice,
  type Village,
} from '../src/engine/village.ts'
import { advanceDay, createGame, type GameState } from '../src/state/game.ts'
import { giveToBuilding, landOnIsland, letterHere } from '../src/state/island.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import {
  boardSettlers,
  buyCatch,
  canFoundVillage,
  decideBoat,
  foundVillage,
  isBoatHere,
  loadBarrels,
  meetRequest,
  mendHull,
  requestHere,
  sellInVillage,
  settlersHere,
  signSailors,
} from '../src/state/village.ts'

const built = (day: number) => ({ given: {}, builtOn: day })

/** A captain ashore on the island, the camp finished and the winter behind. */
const ashore = (level = VILLAGE_LEVEL): GameState => {
  const game = { ...createGame(5, { startPort: 'madeira' }), quietUntil: 1e9 }
  const island: Island = {
    ...(game.island as Island),
    landedOn: 3,
    visitedOn: 95,
    grain: 60,
    sites: { well: built(9), store: built(30), garden: built(52) },
    winter: { endedOn: 93, hungryDays: 2 },
  }
  return {
    ...game,
    day: 100,
    location: { kind: 'sea', at: ISLAND_POSITION },
    career: { ...game.career, xp: xpForLevel(level) },
    player: { ...game.player, gold: 5000 },
    island,
  }
}

const villageOf = (state: GameState): Village => state.island?.village as Village

const withVillage = (state: GameState, changes: Partial<Village>): GameState => ({
  ...state,
  island: {
    ...(state.island as Island),
    village: { ...villageOf(state), ...changes },
  },
})

/** The village founded and everything in it built. */
const settled = (): GameState => {
  const state = foundVillage(ashore(), 'Дзвін')
  return withVillage(state, {
    sites: { market: built(100), tavern: built(100), workshop: built(100) },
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

/** The captain back in the first port where settlers wait today. */
const amongSettlers = (state: GameState): GameState => {
  const portId = PORT_IDS.find((id) => settlersIn(id, state.day))
  if (!portId) throw new Error('nobody waits anywhere')
  return { ...state, location: { kind: 'port', portId } }
}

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

describe('founding the village', () => {
  it('needs the whole camp, the winter behind and a known captain', () => {
    expect(levelOf(ashore().career)).toBe(VILLAGE_LEVEL)
    expect(canFoundVillage(ashore())).toBe(true)
    expect(canFoundVillage(ashore(VILLAGE_LEVEL - 1))).toBe(false)
    const { winter: _winter, ...noWinter } = ashore().island as Island
    expect(canFoundVillage({ ...ashore(), island: noWinter })).toBe(false)
    const island = ashore().island as Island
    const unfinished = {
      ...island,
      sites: { ...island.sites, garden: { given: {} } },
    }
    expect(canFoundVillage({ ...ashore(), island: unfinished })).toBe(false)
  })

  it('keeps a tidy name and the people of the camp', () => {
    const state = foundVillage(ashore(), '  Новий   берег ')
    expect(villageOf(state).name).toBe('Новий берег')
    expect(villageOf(state).people).toBe(40)
    expect(state.career.xp).toBeGreaterThan(ashore().career.xp)
    expect(tidyName('а'.repeat(99))).toHaveLength(TOWN_NAME_LENGTH)
  })

  it('takes no empty name and cannot be done from afar', () => {
    const state = ashore()
    expect(foundVillage(state, '   ')).toBe(state)
    const away: GameState = {
      ...state,
      location: { kind: 'port', portId: 'madeira' },
    }
    expect(foundVillage(away, 'Дзвін')).toBe(away)
  })

  it('is announced by a letter in port', () => {
    const inPort: GameState = {
      ...ashore(),
      location: { kind: 'port', portId: 'madeira' },
    }
    expect(letterHere(inPort)).toBe('name')
  })
})

describe('settlers', () => {
  it('come in groups and the same ones wait for some days', () => {
    const groups = PORT_IDS.flatMap((id) => settlersIn(id, 100) ?? [])
    expect(groups.length).toBeGreaterThan(0)
    for (const { count } of groups) {
      expect(count).toBeGreaterThanOrEqual(SETTLERS_SIZE.min)
      expect(count).toBeLessThanOrEqual(SETTLERS_SIZE.max)
    }
    const port = PORT_IDS.find((id) => settlersIn(id, 100))
    if (port) expect(settlersIn(port, 101)).toEqual(settlersIn(port, 100))
  })

  it('are met only once there is a village', () => {
    expect(settlersHere(amongSettlers(ashore()))).toBeUndefined()
    expect(settlersHere(amongSettlers(settled()))).toBeDefined()
  })

  it('take room in the hold, board once and go ashore on the island', () => {
    const inPort = amongSettlers(settled())
    const count = settlersHere(inPort)?.count ?? 0
    const aboard = boardSettlers(inPort)
    expect(cargoLoad(aboard.player)).toBe(cargoLoad(inPort.player) + count)
    expect(settlersHere(aboard)).toBeUndefined()
    const { state, news } = landOnIsland({
      ...aboard,
      location: { kind: 'sea', at: ISLAND_POSITION },
    })
    expect(villageOf(state).people).toBe(40 + count)
    expect(cargoLoad(state.player)).toBe(cargoLoad(inPort.player))
    expect(news.some(({ kind }) => kind === 'settlers')).toBe(true)
  })

  it('do not come when the village is full', () => {
    const full = withVillage(settled(), { people: VILLAGE_PEOPLE })
    expect(settlersHere(amongSettlers(full))).toBeUndefined()
  })

  it('eat: more people need more grain', () => {
    const few = settled().island as Island
    const many = withVillage(settled(), { people: VILLAGE_PEOPLE }).island as Island
    expect(peopleOf(many)).toBe(VILLAGE_PEOPLE)
    expect(dailyGrain(many)).toBeCloseTo((dailyGrain(few) * VILLAGE_PEOPLE) / 40)
  })

  it('need less grain each than in the camp', () => {
    const { village: _, ...camp } = settled().island as Island
    expect(dailyGrain(settled().island as Island)).toBeLessThan(dailyGrain(camp))
  })
})

describe('the council', () => {
  it('asks one thing at a time and rests in between', () => {
    const first = REQUESTS[0]
    if (!first) throw new Error('no requests')
    const poor = settled()
    expect(meetRequest(poor)).toBe(poor)
    const met = meetRequest(withCargo(poor, first.goodId, first.units + 3))
    expect(met.player.cargo[first.goodId].quantity).toBe(3)
    expect(requestHere(met)).toBeUndefined()
    expect(requestHere({ ...met, day: met.day + REQUEST_PAUSE_DAYS })).toEqual(REQUESTS[1])
  })

  it('counts what a small town needs', () => {
    expect(goalsMet(villageOf(settled()))).toBe(1)
    const ready = withVillage(settled(), {
      people: VILLAGE_PEOPLE,
      requests: [1, 2, 3],
    })
    expect(goalsMet(villageOf(ready))).toBe(3)
  })
})

describe('buildings of the village', () => {
  it('are built from goods over some days', () => {
    let state = foundVillage(ashore(), 'Дзвін')
    state = giveToBuilding(withCargo(withCargo(state, 'wood', 50), 'salt', 20), 'market')
    for (let i = 0; i < 13; i++) state = advanceDay(state)
    expect(isBuilt(state.island as Island, 'market')).toBe(true)
  })

  it('the market takes a little at the usual price and wants more in a month', () => {
    const state = withCargo(settled(), 'salt', 40)
    const sold = sellInVillage(state, 'salt')
    expect(sold.player.cargo.salt.quantity).toBe(40 - MARKET_ROOM.salt)
    expect(sold.player.gold).toBe(state.player.gold + MARKET_ROOM.salt * villagePrice('salt'))
    expect(sellInVillage(sold, 'salt')).toBe(sold)
    let later = sold
    for (let i = 0; i <= MARKET_DAYS; i++) later = advanceDay(later)
    expect(stallRoom(villageOf(later), 'salt')).toBe(MARKET_ROOM.salt)
  })

  it('the market sells dried fish', () => {
    const state = withVillage(settled(), { catch: 8.5 })
    const bought = buyCatch(state)
    expect(bought.player.cargo.fish.quantity).toBe(8)
    expect(bought.player.gold).toBe(state.player.gold - 8 * CATCH_PRICE)
    expect(villageOf(bought).catch).toBeCloseTo(0.5)
  })

  it('the tavern gives a few sailors every ten days, and food', () => {
    const start = settled()
    const state = {
      ...start,
      crew: {
        ...start.crew,
        sailors: SHIP_TYPES[start.ship.type].crew.max - TAVERN_SAILORS,
      },
      stores: { ...start.stores, provisions: 0 },
    }
    const signed = signSailors(state)
    expect(signed.crew.sailors).toBe(state.crew.sailors + TAVERN_SAILORS)
    const thinned = { ...signed, crew: state.crew }
    expect(signSailors(thinned)).toBe(thinned)
    const later = { ...thinned, day: thinned.day + TAVERN_SAILORS_DAYS }
    expect(signSailors(later).crew.sailors).toBe(signed.crew.sailors)
    expect(loadBarrels(state).stores.provisions).toBeGreaterThan(0)
  })

  it('the workshop mends the hull with wood and takes no gold', () => {
    const start = settled()
    const state = { ...start, ship: { ...start.ship, hull: 10 } }
    expect(mendHull(state)).toBe(state)
    const partly = mendHull(withCargo(state, 'wood', 2))
    expect(partly.ship.hull).toBeGreaterThan(10)
    expect(partly.player.cargo.wood.quantity).toBe(0)
    const whole = mendHull(withCargo(state, 'wood', 200))
    expect(whole.ship.hull).toBe(SHIP_TYPES[state.ship.type].hull)
    expect(whole.player.gold).toBe(state.player.gold)
  })

  it('give nothing until they stand', () => {
    const bare = withCargo(foundVillage(ashore(), 'Дзвін'), 'salt', 5)
    expect(sellInVillage(bare, 'salt')).toBe(bare)
    expect(signSailors(bare)).toBe(bare)
    expect(loadBarrels(bare)).toBe(bare)
  })
})

describe('the boat from the fog', () => {
  const waiting = (): GameState => ({ ...settled(), day: 100 + BOAT_DAY })

  it('comes a month after the founding and waits for a word', () => {
    expect(isBoatHere(settled())).toBe(false)
    expect(isBoatHere(waiting())).toBe(true)
    expect(isBoatHere({ ...waiting(), day: 900 })).toBe(true)
  })

  it('remembers each choice', () => {
    const state = waiting()
    const stay = decideBoat(state, 'stay')
    expect(villageOf(stay).people).toBe(40 + BOAT_CREW)
    expect(villageOf(stay).boat?.choice).toBe('stay')
    expect(isBoatHere(stay)).toBe(false)
    expect(villageOf(decideBoat(state, 'oath')).catch).toBe(BOAT_FISH)
    expect(decideBoat(state, 'silver').player.gold).toBe(state.player.gold - BOAT_SILVER)
    const broke = {
      ...state,
      player: { ...state.player, gold: BOAT_SILVER - 1 },
    }
    expect(decideBoat(broke, 'silver')).toBe(broke)
  })
})

describe('the save', () => {
  it('keeps the village and the settlers aboard', () => {
    const storage = memory()
    const state = boardSettlers(amongSettlers(settled()))
    saveGame(storage, state)
    const loaded = loadGame(storage)
    expect(loaded?.island?.village).toEqual(state.island?.village)
    expect(loaded?.player.settlers).toEqual(state.player.settlers)
  })

  it('drops a damaged village but keeps the camp', () => {
    const storage = memory()
    saveGame(storage, withVillage(settled(), { people: 'багато' as unknown as number }))
    const loaded = loadGame(storage)
    expect(loaded?.island?.village).toBeUndefined()
    expect(isBuilt(loaded?.island as Island, 'garden')).toBe(true)
  })
})
