import { describe, expect, it } from 'vitest'
import { ISLAND_POSITION } from '../src/data/island.ts'
import {
  BOAT_LOSS,
  FULL_SECRECY,
  LIGHT_LOWEST,
  MERCHANT_GOODS,
  MERCHANT_LOSS,
  MERCHANT_STAY_DAYS,
  NEWCOMERS,
  RUMOUR_GAIN,
  RUMOUR_PAUSE_DAYS,
  RUMOUR_PRICE,
  SETTLERS_LOSS,
  SIGHTED_LOSS,
} from '../src/data/secrecy.ts'
import { TOWN_PEOPLE } from '../src/data/town.ts'
import { GOODS } from '../src/data/goods.ts'
import {
  advanceSecrecy,
  createSecrecy,
  merchantOn,
  merchantPrice,
  monthOf,
  withChange,
  withRumour,
  zoneOf,
  type Secrecy,
} from '../src/engine/secrecy.ts'
import { createIsland, newsOf } from '../src/engine/island.ts'
import { advanceVillage, createTown, createVillage, secrecyOf } from '../src/engine/village.ts'
import {
  advanceDay,
  createGame,
  milesToday,
  passDay,
  planVoyage,
  type GameState,
} from '../src/state/game.ts'
import { landOnIsland } from '../src/state/island.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import {
  buyFromMerchant,
  decideLamp,
  isLampUndecided,
  merchantOffers,
  secrecyNow,
  taleBar,
  tellTale,
} from '../src/state/secrecy.ts'
import { decideBoat } from '../src/state/village.ts'

const FOUNDED = 300

const hidden = (change: Partial<Secrecy> = {}): Secrecy => ({
  level: FULL_SECRECY,
  log: [],
  ...change,
})

const run = (secrecy: Secrecy, days: number, from = FOUNDED): Secrecy => {
  let now = secrecy
  for (let day = from + 1; day <= from + days; day++)
    now = advanceSecrecy(now, { day, foundedOn: FOUNDED, isSighted: false }).secrecy
  return now
}

const built = { given: {}, builtOn: 5 }

/** A small town of 236 people with its lighthouse, the captain ashore. */
const ashore = (secrecy?: Secrecy): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  const town = {
    ...createTown(FOUNDED),
    sites: { hospital: built, shipyard: built, lighthouse: built },
    ...(secrecy && { secrecy }),
  }
  return {
    ...start,
    quietUntil: 1e9,
    day: 400,
    player: { ...start.player, gold: 20_000 },
    location: { kind: 'sea', at: ISLAND_POSITION },
    island: {
      ...createIsland(),
      landedOn: 3,
      visitedOn: 390,
      grain: 150,
      sites: { well: built, store: built, garden: built },
      winter: { endedOn: 93, hungryDays: 0 },
      village: {
        ...createVillage('Дзвін', 100, 236),
        sites: { market: built, tavern: built, workshop: built },
        requests: [110, 120, 130, 140, 150],
        boat: { day: 130, choice: 'oath' },
        town,
      },
    },
  }
}

const inPort = (state: GameState): GameState => ({
  ...state,
  location: { kind: 'port', portId: 'lisbon' },
})

describe('the scale', () => {
  it('starts full, less what the boat from the fog cost', () => {
    expect(createSecrecy(undefined).level).toBe(FULL_SECRECY)
    expect(createSecrecy('stay').level).toBe(FULL_SECRECY)
    expect(createSecrecy('oath').level).toBe(FULL_SECRECY - BOAT_LOSS.oath)
  })

  it('has four levels', () => {
    const levels = [100, 75, 74, 50, 49, 25, 24, 0]
    expect(levels.map((level) => zoneOf(hidden({ level })))).toEqual([
      'legend',
      'legend',
      'rumours',
      'rumours',
      'sought',
      'sought',
      'known',
      'known',
    ])
  })

  it('never leaves its ends and writes down only what really changed', () => {
    const low = withChange(hidden({ level: 2 }), { day: 1, reason: 'merchant', change: -5 })
    expect(low.level).toBe(0)
    expect(low.log).toEqual([{ day: 1, reason: 'merchant', change: -2 }])
    const full = withChange(hidden(), { day: 1, reason: 'watch', change: 1 })
    expect(full.log).toEqual([])
  })

  it('gathers the month by reason and forgets what is older', () => {
    const lit = run(hidden({ lamp: { state: 'lit', since: FOUNDED } }), 60)
    expect(monthOf(lit)).toEqual([{ reason: 'light', change: -10 }])
  })
})

describe('the lighthouse', () => {
  it('costs a mark in three days, but never below its floor', () => {
    const lamp = { state: 'lit', since: FOUNDED } as const
    expect(run(hidden({ lamp }), 15).level).toBe(FULL_SECRECY - 5)
    expect(
      run(hidden({ level: LIGHT_LOWEST, lamp, merchantOn: 1e6, crowdOn: 1e6 }), 50).level,
    ).toBe(LIGHT_LOWEST)
  })

  it('gives a mark back in ten days when dark, and nothing while undecided', () => {
    const lamp = { state: 'dark', since: FOUNDED } as const
    expect(run(hidden({ level: 80, lamp }), 40).level).toBe(84)
    expect(run(hidden({ level: 80 }), 40).level).toBe(80)
  })

  it('is decided on the island, as often as the captain likes', () => {
    const state = ashore()
    expect(isLampUndecided(state)).toBe(true)
    expect(islandTasks(state)[0]).toEqual({ kind: 'lamp' })
    const lit = decideLamp(state, 'lit')
    expect(secrecyNow(lit)?.lamp).toEqual({ state: 'lit', since: 400 })
    expect(isLampUndecided(lit)).toBe(false)
    expect(secrecyNow(decideLamp(lit, 'dark'))?.lamp?.state).toBe('dark')
    expect(decideLamp(inPort(state), 'lit')).toEqual(inPort(state))
  })

  it('brings the ship in faster over the last miles, and only on the way to the island', () => {
    const near = { lat: ISLAND_POSITION.lat + 1.5, lon: ISLAND_POSITION.lon }
    const sailing = (state: GameState): GameState => {
      const lying: GameState = { ...state, location: { kind: 'sea', at: near } }
      const plan = planVoyage(lying, { kind: 'sea', at: ISLAND_POSITION })
      if (!plan) throw new Error('No way to the island')
      return {
        ...lying,
        voyage: { destination: plan.destination, course: { path: plan.path, sailed: 0 } },
      }
    }
    const dark = milesToday(sailing(ashore()))
    const lit = sailing(decideLamp(ashore(), 'lit'))
    expect(milesToday(lit)).toBeCloseTo(dark * 1.25)
    const { voyage: _none, ...lying } = lit
    expect(milesToday(lying)).toBeCloseTo(dark)
  })
})

describe('foreign merchants', () => {
  it('never look for a legend', () => {
    expect(run(hidden(), 200).merchantOn).toBeUndefined()
  })

  it('come once the island is talked about, cost secrecy, and sail on', () => {
    const rumoured = hidden({ level: 60 })
    const came = run(rumoured, 30)
    expect(came.merchant).toEqual(merchantOn(FOUNDED + 30))
    expect(came.level).toBe(60 - MERCHANT_LOSS)
    expect(run(came, MERCHANT_STAY_DAYS, FOUNDED + 30).merchant).toBeUndefined()
    expect(run(rumoured, 100).level).toBe(60 - 3 * MERCHANT_LOSS)
  })

  it('bring rare goods at no bargain', () => {
    for (let day = 0; day < 60; day++) {
      const merchant = merchantOn(day)
      expect(MERCHANT_GOODS).toContain(merchant.goodId)
      expect(merchant.units).toBeGreaterThan(0)
      expect(merchantPrice(merchant)).toBeGreaterThan(GOODS[merchant.goodId].basePrice)
    }
  })

  it('sell what fits in the hold and the purse', () => {
    const merchant = merchantOn(398)
    const state = ashore(hidden({ level: 60, merchant, merchantOn: 398 }))
    const offer = merchantOffers(state)[0]
    expect(offer?.canBuy).toBe(merchant.units)
    const bought = buyFromMerchant(state)
    expect(bought.player.cargo[merchant.goodId].quantity).toBe(merchant.units)
    expect(bought.player.gold).toBe(20_000 - merchant.units * merchantPrice(merchant))
    expect(merchantOffers(bought)[0]?.units).toBe(0)
    expect(buyFromMerchant(bought)).toBe(bought)
    const poor = { ...state, player: { ...state.player, gold: merchantPrice(merchant) - 1 } }
    expect(buyFromMerchant(poor)).toBe(poor)
  })

  it('buy from the stalls and are told of on landing', () => {
    const state = ashore(hidden({ level: 60, merchantOn: 371 }))
    const village = state.island?.village
    if (!village || !state.island) throw new Error('No village')
    const after = advanceVillage({ ...village, stalls: { salt: 10 } }, 401, true)
    expect(after.stalls.salt).toBeLessThan(6)
    expect(newsOf({ ...state.island, village: after }).map(({ kind }) => kind)).toContain(
      'merchant',
    )
  })
})

describe('people who find the way themselves', () => {
  const grow = (level: number, isFed: boolean, people = 236) => {
    const village = ashore(hidden({ level, merchantOn: 1e6 })).island?.village
    if (!village) throw new Error('No village')
    return advanceVillage({ ...village, people }, 401, isFed)
  }

  it('come by the month once the island is sought', () => {
    expect(grow(60, true).people).toBe(236)
    expect(grow(40, true).people).toBe(236 + (NEWCOMERS.sought ?? 0))
    expect(grow(10, true).people).toBe(236 + (NEWCOMERS.known ?? 0))
  })

  it('do not stay without bread or homes', () => {
    expect(grow(10, false).people).toBe(236)
    expect(grow(10, true, TOWN_PEOPLE - 3).people).toBe(TOWN_PEOPLE)
  })

  it('are told of once on landing', () => {
    const state = ashore(hidden({ level: 10, merchantOn: 1e6 }))
    const next = advanceDay(state)
    const { state: landed, news } = landOnIsland(next)
    expect(news).toContainEqual({ kind: 'newcomers', day: 390, count: NEWCOMERS.known })
    expect(landed.island?.village?.town?.newcomers).toBeUndefined()
    expect(landed.career.xp).toBe(next.career.xp)
  })
})

describe('what gives the island away', () => {
  it('is each group of settlers', () => {
    const state = ashore(hidden())
    const settlers = [1, 2].map((kind) => ({ id: `lisbon-${kind}`, kind, count: 20 }))
    const { state: landed } = landOnIsland({ ...state, player: { ...state.player, settlers } })
    expect(secrecyNow(landed)?.level).toBe(FULL_SECRECY - 2 * SETTLERS_LOSS)
  })

  it('is a foreign ship that meets the captain near it, once in ten days', () => {
    const at = { lat: ISLAND_POSITION.lat + 1, lon: ISLAND_POSITION.lon }
    const state = ashore(hidden())
    const [ship, ...others] = state.fleet
    if (!ship) throw new Error('No ships')
    const { port: _out, course: _still, ...afloat } = ship
    const met = { ...state, fleet: [{ ...afloat, at, restDays: 50 }, ...others] }
    const once = passDay(met).state
    expect(secrecyNow(once)?.level).toBe(FULL_SECRECY - SIGHTED_LOSS)
    expect(secrecyNow(passDay(once).state)?.level).toBe(FULL_SECRECY - SIGHTED_LOSS)
    const far = passDay(inPort(met)).state
    expect(secrecyNow(far)?.level).toBe(FULL_SECRECY)
  })

  it('is the boat from the fog, at once when the town has already grown', () => {
    const state = ashore(hidden())
    const village = state.island?.village
    if (!village || !state.island) throw new Error('No village')
    const { boat: _waiting, ...rest } = village
    const waiting = { ...state, island: { ...state.island, village: rest } }
    expect(secrecyNow(decideBoat(waiting, 'oath'))?.level).toBe(FULL_SECRECY - BOAT_LOSS.oath)
  })
})

describe('a false tale', () => {
  it('is told in a port, for gold, once a month', () => {
    const state = inPort(ashore(hidden({ level: 60 })))
    const told = tellTale(state)
    expect(secrecyNow(told)?.level).toBe(60 + RUMOUR_GAIN)
    expect(told.player.gold).toBe(state.player.gold - RUMOUR_PRICE)
    expect(taleBar(told)).toBe('too-soon')
    expect(tellTale(told)).toBe(told)
    expect(taleBar({ ...told, day: told.day + RUMOUR_PAUSE_DAYS })).toBeUndefined()
  })

  it('is not told at sea, without gold, or of a perfect legend', () => {
    const state = ashore(hidden({ level: 60 }))
    expect(tellTale(state)).toBe(state)
    const port = inPort(state)
    expect(taleBar({ ...port, player: { ...port.player, gold: 10 } })).toBe('no-gold')
    expect(taleBar(inPort(ashore(hidden())))).toBe('legend')
  })
})

describe('saves', () => {
  const reload = (state: GameState): GameState | undefined => {
    const kept = new Map<string, string>()
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    }
    saveGame(storage, state)
    return loadGame(storage)
  }

  it('keep the secret whole', () => {
    const secrecy = withRumour(
      hidden({ level: 60, lamp: { state: 'lit', since: 350 }, merchant: merchantOn(398) }),
      399,
      'lisbon',
    )
    expect(reload(ashore(secrecy))?.island?.village?.town?.secrecy).toEqual(secrecy)
  })

  it('open a town from before the secret, less what the boat cost', () => {
    const state = ashore()
    const town = state.island?.village?.town
    if (!town || !state.island?.village) throw new Error('No town')
    const { secrecy: _none, ...old } = town
    const before = {
      ...state,
      island: { ...state.island, village: { ...state.island.village, town: old } },
    }
    const loaded = reload(before)
    expect(loaded && secrecyNow(loaded)?.level).toBe(FULL_SECRECY - BOAT_LOSS.oath)
  })

  it('lose only a damaged secret, not the town', () => {
    const loaded = reload(ashore(hidden({ level: Number.NaN })))
    expect(loaded?.island?.village?.town).toBeDefined()
    expect(loaded?.island?.village && secrecyOf(loaded.island.village)?.level).toBe(90)
  })
})
