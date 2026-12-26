import { describe, expect, it } from 'vitest'
import { SQUADRON_IDS } from '../src/data/fleet.ts'
import {
  COUNCIL_REQUESTS,
  DEALER_GOLD,
  GOVERNOR_GOLD,
  GOVERNOR_LEAVERS,
  PURSE,
  PURSE_DAYS,
  TOWER_ENDING_IDS,
  type EndingId,
} from '../src/data/endings.ts'
import { FREE_CITY_PEOPLE } from '../src/data/freeCity.ts'
import { ISLAND_POSITION } from '../src/data/island.ts'
import { convoysOf } from '../src/engine/convoys.ts'
import { createIsland, type Island } from '../src/engine/island.ts'
import { isHostile } from '../src/engine/reputation.ts'
import { withAnswer } from '../src/engine/raiders.ts'
import {
  cityOf,
  createFreePort,
  createTown,
  createVillage,
  hasCityFlag,
  homesOf,
  requestAt,
  requestsOf,
  type FreeCity,
  type Village,
} from '../src/engine/village.ts'
import { canStrikeBell } from '../src/state/bellNight.ts'
import {
  canRaiseFlag,
  dealerLots,
  dealerPurse,
  isTomeShipOffered,
  raiseFlag,
  sellToDealer,
  signKingsLetter,
  takeTomeShip,
  towerFlags,
} from '../src/state/endings.ts'
import { flagOf, writeToCrown } from '../src/state/freeCity.ts'
import { advanceDay, createGame, endingNow, type GameState } from '../src/state/game.ts'
import { landOnIsland } from '../src/state/island.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import { saldanaNow } from '../src/state/saldana.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import { decideLamp, secrecyNow, taleBar } from '../src/state/secrecy.ts'

const built = { given: {}, builtOn: 5 }
const TODAY = 700

/** A captain ashore in the full city, Kruk being a friend of it if asked for. */
const inCity = (change: Partial<FreeCity>, isKrukFriend = false): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  const town = createTown(300, 'stay')
  const met = { cameOn: 380, isWaiting: true as const, calmUntil: 400 }
  return {
    ...start,
    quietUntil: 1e9,
    day: TODAY,
    location: { kind: 'sea', at: ISLAND_POSITION },
    island: {
      ...createIsland(),
      landedOn: 3,
      visitedOn: 690,
      grain: 240,
      sites: { well: built, store: built, garden: built },
      winter: { endedOn: 93, hungryDays: 0 },
      village: {
        ...createVillage('Дзвін', 100, FREE_CITY_PEOPLE),
        sites: { market: built, tavern: built, workshop: built },
        boat: { day: 130, choice: 'stay' },
        town: {
          ...town,
          sites: { hospital: built, shipyard: built, lighthouse: built },
          ...(isKrukFriend && { raiders: withAnswer(met, 'harbour', 400) }),
          port: {
            ...createFreePort(500),
            sites: { school: built, bank: built, fort: built },
            city: {
              foundedOn: 600,
              sites: { hall: built, mint: built, guardship: built },
              letters: {},
              ...change,
            },
          },
        },
      },
    },
  }
}

const villageOf = (state: GameState): Village => (state.island as Island).village as Village

/** The dawn after the night of the bell. */
const atDawn = (isKrukFriend = false): GameState =>
  inCity({ held: { day: TODAY, way: 'seals' } }, isKrukFriend)

/** The king's letter lies on the table. */
const atTable = (): GameState => inCity({ night: { struckOn: TODAY, squadron: SQUADRON_IDS } })

const endedAs = (kind: EndingId): GameState =>
  kind === 'governor' ? signKingsLetter(atTable()) : raiseFlag(atDawn(true), kind)

const after = (state: GameState, days: number): GameState =>
  Array.from({ length: days }).reduce<GameState>((now) => advanceDay(now), state)

/** The same game with bread enough for any wait. */
const wellFed = (state: GameState): GameState => ({
  ...state,
  island: { ...(state.island as Island), grain: 2000 },
})

const reloaded = (state: GameState): GameState | undefined => {
  const kept = new Map<string, string>()
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
  saveGame(storage, state)
  return loadGame(storage) ?? undefined
}

describe('the flag on the tower', () => {
  it('waits until the night of the bell is behind', () => {
    expect(canRaiseFlag(inCity({}))).toBe(false)
    expect(canRaiseFlag(atTable())).toBe(false)
    expect(canRaiseFlag(atDawn())).toBe(true)
  })

  it('is black only where Kruk was given the harbour', () => {
    expect(towerFlags(atDawn())).toEqual(['free', 'ghost'])
    expect(towerFlags(atDawn(true))).toEqual([...TOWER_ENDING_IDS])
    const state = atDawn()
    expect(raiseFlag(state, 'pirate')).toBe(state)
  })

  it('is raised once and for all', () => {
    const state = raiseFlag(atDawn(), 'free')
    expect(endingNow(state)).toEqual({ kind: 'free', day: TODAY })
    expect(canRaiseFlag(state)).toBe(false)
    expect(raiseFlag(state, 'ghost')).toBe(state)
  })

  it('leads the list of tasks until it is raised', () => {
    expect(islandTasks(atDawn()).some(({ kind }) => kind === 'flag')).toBe(true)
    expect(islandTasks(endedAs('ghost')).some(({ kind }) => kind === 'flag')).toBe(false)
  })

  it('flies from the captain’s own masthead too', () => {
    expect(flagOf(endedAs('free'))).toBe('city')
    expect(flagOf(endedAs('governor'))).toBe('king')
    expect(flagOf(endedAs('pirate'))).toBe('black')
    expect(flagOf(endedAs('ghost'))).toBeUndefined()
  })
})

describe('after any end', () => {
  it.each(['free', 'governor', 'pirate', 'ghost'] as const)('%s lets the game go on', (kind) => {
    const state = endedAs(kind)
    expect(endingNow(state)?.kind).toBe(kind)
    expect(canStrikeBell(state)).toBe(false)
    expect(saldanaNow(state)).toBeUndefined()
    expect(taleBar(state)).toBe('legend')
    const level = secrecyNow(state)?.level
    const later = after(wellFed(state), 70)
    expect(later.day).toBe(TODAY + 70)
    expect(secrecyNow(later)?.level).toBe(level)
    expect(endingNow(later)?.kind).toBe(kind)
  })

  it.each(['free', 'governor', 'pirate', 'ghost'] as const)('%s survives a reload', (kind) => {
    const state = after(wellFed(endedAs(kind)), PURSE_DAYS + 1)
    expect(endingNow(reloaded(state) as GameState)).toEqual(endingNow(state))
  })

  it('drops a broken end from a save and leaves the city as it was', () => {
    const broken = inCity({
      held: { day: TODAY, way: 'seals' },
      ending: { kind: 'empire' as EndingId, day: TODAY },
    })
    const state = reloaded(broken)
    expect(state && endingNow(state)).toBeUndefined()
  })
})

describe('the countries', () => {
  it('think worse of the captain, but arrest nobody for a flag', () => {
    const dawn = atDawn(true)
    const known = { ...dawn, reputation: { england: 60, france: 10, poland: -70 } }
    const { reputation } = raiseFlag(known, 'pirate')
    expect(reputation).toMatchObject({ england: 20, france: -25, poland: -70, venice: -25 })
    expect(isHostile(reputation, 'france')).toBe(false)
  })
})

describe('a free city', () => {
  it('puts money by, and the captain takes it on landing', () => {
    const state = after(wellFed(endedAs('free')), 2 * PURSE_DAYS)
    expect(endingNow(state)?.purse).toBe(2 * PURSE.free)
    const { state: ashore } = landOnIsland(state)
    expect(ashore.player.gold - state.player.gold).toBeGreaterThanOrEqual(2 * PURSE.free)
    expect(endingNow(ashore)?.purse).toBeUndefined()
  })

  it('gives Tome’s ship to the captain once', () => {
    const state = endedAs('free')
    expect(isTomeShipOffered(state)).toBe(true)
    const taken = takeTomeShip(state)
    expect(convoysOf(taken.convoys)).toHaveLength(1)
    expect(isTomeShipOffered(taken)).toBe(false)
    expect(takeTomeShip(taken)).toBe(taken)
    expect(convoysOf((reloaded(taken) as GameState).convoys)).toHaveLength(1)
  })

  it('never runs out of requests, round and round', () => {
    const village = villageOf(endedAs('free'))
    const first = requestsOf(village).length
    expect(requestAt(village, first)).toEqual(COUNCIL_REQUESTS[0])
    expect(requestAt(village, first + COUNCIL_REQUESTS.length)).toEqual(COUNCIL_REQUESTS[0])
    expect(requestAt(villageOf(endedAs('pirate')), first)).toBeUndefined()
  })
})

describe('the king’s governor', () => {
  it('is paid at once, loses people and friends, and gets no seals', () => {
    const before = atTable()
    const state = signKingsLetter(before)
    expect(state.player.gold - before.player.gold).toBe(GOVERNOR_GOLD)
    const village = villageOf(state)
    expect(village.people).toBe(FREE_CITY_PEOPLE - GOVERNOR_LEAVERS)
    expect(homesOf(village)).toBe(village.people)
    expect(hasCityFlag(village)).toBe(false)
    expect(state.reputation.spain).toBe(100)
    expect(state.reputation.england).toBeLessThan(0)
    expect(cityOf(village)?.night).toBeUndefined()
    expect(writeToCrown(state, 'england')).toBe(state)
  })

  it('cannot sign what has been burnt or was never brought', () => {
    const burnt = inCity({ night: { struckOn: TODAY, squadron: SQUADRON_IDS, isRefused: true } })
    expect(signKingsLetter(burnt)).toBe(burnt)
    const quiet = inCity({})
    expect(signKingsLetter(quiet)).toBe(quiet)
  })
})

describe('the pirates’ harbour', () => {
  const laden = (): GameState => {
    const state = endedAs('pirate')
    const { player } = state
    const cargo = { ...player.cargo, silk: { quantity: 400, averageCost: 20 } }
    return { ...state, player: { ...player, cargo } }
  }

  it('has a dealer who buys until his month’s gold is spent', () => {
    const state = laden()
    const lot = dealerLots(state).find(({ goodId }) => goodId === 'silk')
    expect(lot?.units).toBeLessThan(400)
    const sold = sellToDealer(state, 'silk')
    expect(sold.player.gold).toBeGreaterThan(state.player.gold)
    expect(sold.player.gold - state.player.gold).toBeLessThanOrEqual(DEALER_GOLD)
    expect(sellToDealer(sold, 'silk')).toBe(sold)
    expect(dealerPurse(after(wellFed(sold), PURSE_DAYS))).toBe(DEALER_GOLD)
  })

  it('has no dealer under any other flag, and no honest merchants under this one', () => {
    expect(dealerPurse(endedAs('free'))).toBeUndefined()
    expect(secrecyNow(after(wellFed(endedAs('pirate')), 40))?.merchant).toBeUndefined()
  })
})

describe('a city that has vanished', () => {
  it('lights no lamp any more and is sought by nobody', () => {
    const state = endedAs('ghost')
    expect(secrecyNow(state)).toMatchObject({ level: 100, lamp: { state: 'dark' } })
    expect(decideLamp(state, 'lit')).toBe(state)
  })
})
