import { describe, expect, it } from 'vitest'
import type { GoodId } from '../src/data/goods.ts'
import {
  BUILDING_IDS,
  BUILDINGS,
  CAMP_FIRST_GRAIN,
  CAMP_GRAIN_ROOM,
  FIRST_WINTER_DAYS,
  GOOD_WINTER_HUNGRY_DAYS,
  ISLAND_POSITION,
  STOREHOUSE_GRAIN_ROOM,
  WINTER_LETTER_DAY,
  WRECK_WOOD,
} from '../src/data/island.ts'
import {
  advanceIsland,
  builtCount,
  createIsland,
  dailyGrain,
  giveToSite,
  grainDays,
  grainRoom,
  isBuilt,
  isCampComplete,
  journalOf,
  lacking,
  type Island,
} from '../src/engine/island.ts'
import { addToLot } from '../src/engine/trade.ts'
import {
  advanceDay,
  createGame,
  planVoyage,
  sailTo,
  START_PORTS,
  toPort,
  type GameState,
} from '../src/state/game.ts'
import {
  canLandOnIsland,
  giveGrain,
  giveToBuilding,
  goodsToGive,
  grainToGive,
  landOnIsland,
  letterHere,
  readLetter,
  takeWreckWood,
} from '../src/state/island.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'

const offIsland = (cargo: Partial<Record<GoodId, number>> = {}): GameState => {
  const game = createGame(1)
  const lots = { ...game.player.cargo }
  for (const [goodId, units] of Object.entries(cargo) as [GoodId, number][])
    lots[goodId] = addToLot(lots[goodId], units, units * 10)
  return {
    ...game,
    player: { ...game.player, cargo: lots },
    location: { kind: 'sea', at: ISLAND_POSITION },
  }
}

const landed = (grain: number): Island => ({
  ...createIsland(),
  landedOn: 1,
  visitedOn: 1,
  grain,
})

const after = (island: Island, days: number, from = 1): Island => {
  let next = island
  for (let day = from + 1; day <= from + days; day++) next = advanceIsland(next, day)
  return next
}

const supplied = (island: Island, id: (typeof BUILDING_IDS)[number]): Island =>
  lacking(island, id).reduce((now, { goodId, units }) => giveToSite(now, id, goodId, units), island)

describe('the camp', () => {
  it('waits, eating nothing, until the captain first comes back', () => {
    expect(after(createIsland(), 200)).toEqual(createIsland())
  })

  it('eats a day of grain a day, then goes hungry but loses nobody and nothing', () => {
    const island = after(landed(5), 8)
    expect(island.grain).toBe(0)
    expect(island.hungryDays).toBe(3)
  })

  it('starts a building only once everything is there', () => {
    const [first] = BUILDINGS.garden.needs
    const half = giveToSite(landed(20), 'garden', first.goodId, first.units)
    expect(half.sites.garden.daysLeft).toBeUndefined()
    expect(isBuilt(after(half, 20), 'garden')).toBe(false)
    expect(supplied(half, 'garden').sites.garden.daysLeft).toBe(BUILDINGS.garden.days)
  })

  it('stands still on hungry days and goes on once fed', () => {
    const { days } = BUILDINGS.well
    const hungry = after(supplied(landed(days - 2), 'well'), 30)
    expect(hungry.sites.well.daysLeft).toBe(2)
    expect(isBuilt(after({ ...hungry, grain: 5 }, 2, 31), 'well')).toBe(true)
  })

  it('keeps more under a roof and eats less with gardens', () => {
    const start = landed(CAMP_GRAIN_ROOM)
    expect(grainRoom(start)).toBe(CAMP_GRAIN_ROOM)
    const done = after(supplied(supplied(supplied(start, 'store'), 'garden'), 'well'), 14)
    expect(isCampComplete(done)).toBe(true)
    expect(grainRoom(done)).toBe(STOREHOUSE_GRAIN_ROOM)
    expect(dailyGrain(done)).toBe(0.5)
    expect(grainDays({ ...done, grain: 10 })).toBe(20)
  })

  it('ends its first winter counted from the first landing, well fed or hungry', () => {
    const fed = after(landed(200), FIRST_WINTER_DAYS)
    expect(fed.winter).toEqual({ endedOn: 1 + FIRST_WINTER_DAYS, hungryDays: 0 })
    expect(journalOf(fed).at(-1)).toMatchObject({ kind: 'winter', isGood: true })
    const hungry = after(landed(FIRST_WINTER_DAYS - GOOD_WINTER_HUNGRY_DAYS - 1), FIRST_WINTER_DAYS)
    expect(journalOf(hungry).at(-1)).toMatchObject({ kind: 'winter', isGood: false })
  })
})

describe('the captain on the island', () => {
  it('can be reached from every port a game starts in', () => {
    for (const startPort of START_PORTS) {
      const plan = planVoyage(createGame(1, { startPort }), { kind: 'sea', at: ISLAND_POSITION })
      expect(plan, startPort).toBeDefined()
    }
  })

  it('lands only off the beach, at anchor', () => {
    expect(canLandOnIsland(createGame(1))).toBe(false)
    expect(canLandOnIsland(offIsland())).toBe(true)
    const away: GameState = { ...offIsland(), location: { kind: 'sea', at: { lat: 32, lon: -20.5 } } }
    expect(landOnIsland(away)).toEqual({ state: away, news: [] })
  })

  it('starts the clock and gives experience on the first landing, once', () => {
    const first = landOnIsland(offIsland())
    expect(first.news).toEqual([{ kind: 'landing', day: 1 }])
    expect(first.state.island).toMatchObject({ landedOn: 1, grain: CAMP_FIRST_GRAIN })
    expect(first.state.career.xp).toBeGreaterThan(0)
    const again = landOnIsland(first.state)
    expect(again.news).toEqual([])
    expect(again.state.career.xp).toBe(first.state.career.xp)
  })

  it('hands over no more grain than there is room for', () => {
    const { state } = landOnIsland(offIsland({ grain: 50 }))
    const room = CAMP_GRAIN_ROOM - CAMP_FIRST_GRAIN
    expect(grainToGive(state)).toBe(room)
    const given = giveGrain(state)
    expect(given.island?.grain).toBe(CAMP_GRAIN_ROOM)
    expect(given.player.cargo.grain.quantity).toBe(50 - room)
    expect(giveGrain(given)).toBe(given)
  })

  it('takes the planks of the wreck once, and they are enough for the well', () => {
    const planked = takeWreckWood(landOnIsland(offIsland()).state)
    expect(planked.player.cargo.wood.quantity).toBe(WRECK_WOOD)
    expect(takeWreckWood(planked)).toBe(planked)
    const digging = giveToBuilding(planked, 'well')
    expect(digging.player.cargo.wood.quantity).toBe(WRECK_WOOD - BUILDINGS.well.needs[0].units)
    expect(digging.island?.sites.well.daysLeft).toBe(BUILDINGS.well.days)
    expect(goodsToGive(digging, 'well')).toEqual([])
  })

  it('leaves the planks when the hold is full', () => {
    const { state } = landOnIsland(offIsland({ salt: 95 }))
    expect(takeWreckWood(state)).toBe(state)
  })

  it('hears on his return what was built while the world went on without him', () => {
    let game = giveToBuilding(takeWreckWood(landOnIsland(offIsland()).state), 'well')
    for (let day = 0; day < BUILDINGS.well.days; day++) game = advanceDay(game)
    const back = landOnIsland({ ...game, daysAtSea: 9, crew: { sailors: 6, sick: { count: 2, days: 5 } } })
    expect(back.news).toMatchObject([{ kind: 'built', building: 'well' }])
    expect(back.state.daysAtSea).toBe(0)
    expect(back.state.crew).toEqual({ sailors: 8 })
    expect(builtCount(back.state.island ?? createIsland())).toBe(1)
  })
})

describe('letters', () => {
  it('put the island on the chart of a captain whose save is older than it', () => {
    const { island: _none, ...old } = createGame(1)
    expect(letterHere(old)).toBe('summons')
    const read = readLetter(old)
    expect(read.island).toEqual(createIsland())
    expect(letterHere(read)).toBeUndefined()
    expect(letterHere({ ...old, location: { kind: 'sea', at: ISLAND_POSITION } })).toBeUndefined()
  })

  it('come once in the first winter', () => {
    const game: GameState = { ...createGame(1), island: landed(10), day: 1 + WINTER_LETTER_DAY }
    expect(letterHere({ ...game, day: WINTER_LETTER_DAY })).toBeUndefined()
    expect(letterHere(game)).toBe('winter')
    expect(letterHere(readLetter(game))).toBeUndefined()
  })
})

describe('saving', () => {
  const store = () => {
    const kept = new Map<string, string>()
    return {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    }
  }

  it('keeps the camp as it is', () => {
    const storage = store()
    const game = giveToBuilding(landOnIsland(offIsland({ wood: 30 })).state, 'store')
    saveGame(storage, game)
    expect(loadGame(storage)?.island).toEqual(game.island)
  })

  it('drops a damaged camp, not the game', () => {
    const storage = store()
    const game = createGame(1)
    saveGame(storage, game)
    storage.setItem(SAVE_KEY, (storage.getItem(SAVE_KEY) ?? '').replace('"well"', '"wall"'))
    const loaded = loadGame(storage)
    expect(loaded?.day).toBe(game.day)
    expect(loaded?.island).toBeUndefined()
  })
})

it('a hoy sails from Madeira to the island and back', () => {
  const out = sailTo(
    { ...createGame(2, { startPort: 'madeira' }), quietUntil: 1e9 },
    { kind: 'sea', at: ISLAND_POSITION },
  )
  if (!out.ok) throw new Error(out.error)
  expect(canLandOnIsland(out.state)).toBe(true)
  const home = sailTo(landOnIsland(out.state).state, toPort('madeira'))
  expect(home.ok && home.state.location).toEqual(toPort('madeira'))
})
