import { describe, expect, it } from 'vitest'
import {
  FREE_PORT_GRAIN_ROOM,
  FREE_PORT_LEVEL,
  FREE_PORT_MERCHANT_LOSS,
  FREE_PORT_MERCHANT_STAY_DAYS,
  FREE_PORT_PEOPLE,
  FREE_PORT_SETTLERS_SIZE,
  HOME_BANK_RATE,
  MOORING_FEE,
} from '../src/data/freePort.ts'
import { BUILDINGS, FREE_PORT_BUILDING_IDS, ISLAND_POSITION } from '../src/data/island.ts'
import { FORT_GUNS, FORT_RANGE, FORT_RELOAD_SECONDS } from '../src/data/liveBattle.ts'
import { TOWN_PEOPLE, TOWN_REQUESTS } from '../src/data/town.ts'
import { advanceBank, homeSavings, moveHome } from '../src/engine/bank.ts'
import { xpForLevel } from '../src/engine/career.ts'
import {
  ageOf,
  buildingsNow,
  createIsland,
  dailyGrain,
  grainRoom,
  isBuilt,
  newsOf,
  raidShare,
  type Island,
} from '../src/engine/island.ts'
import { startLive, stepLive, type LiveSetup } from '../src/engine/liveBattle.ts'
import { createSaldana } from '../src/engine/saldana.ts'
import { MERCHANT_LOSS } from '../src/data/secrecy.ts'
import { advanceSecrecy, createSecrecy, merchantsOf, type Secrecy } from '../src/engine/secrecy.ts'
import {
  createFreePort,
  createTown,
  createVillage,
  goalsOf,
  homesOf,
  type FreePort,
  type Village,
} from '../src/engine/village.ts'
import { advanceDay, createGame, type GameState } from '../src/state/game.ts'
import { giveToBuilding, landOnIsland, letterHere } from '../src/state/island.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import { buyFromMerchant, merchantOffers } from '../src/state/secrecy.ts'
import { canFoundPort, foundPort, moveSavings, settlersHere } from '../src/state/village.ts'

const built = { given: {}, builtOn: 5 }
const TODAY = 400

const quiet = (change: Partial<Secrecy> = {}): Secrecy => ({
  ...createSecrecy('stay'),
  lamp: { state: 'dark', since: 350 },
  merchantOn: 1e6,
  crowdOn: 1e6,
  ...change,
})

/** A captain ashore in a small town with everything a port needs. */
const ashore = (level = FREE_PORT_LEVEL, secrecy = quiet()): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  return {
    ...start,
    quietUntil: 1e9,
    day: TODAY,
    career: { ...start.career, xp: xpForLevel(level) },
    player: { ...start.player, gold: 20_000 },
    location: { kind: 'sea', at: ISLAND_POSITION },
    island: {
      ...createIsland(),
      landedOn: 3,
      visitedOn: 390,
      grain: 150,
      letterRead: true,
      nameLetterRead: true,
      townLetterRead: true,
      sites: { well: built, store: built, garden: built },
      winter: { endedOn: 93, hungryDays: 0 },
      village: {
        ...createVillage('Дзвін', 100, TOWN_PEOPLE),
        sites: { market: built, tavern: built, workshop: built },
        requests: Array.from({ length: TOWN_REQUESTS.length }, (_, i) => 110 + i * 20),
        boat: { day: 130, choice: 'stay' },
        town: {
          ...createTown(300),
          secrecy,
          raiders: { cameOn: 310, calmUntil: 1e6 },
          sites: { hospital: built, shipyard: built, lighthouse: built },
        },
      },
    },
  }
}

const islandOf = (state: GameState): Island => state.island as Island
const villageOf = (state: GameState): Village => islandOf(state).village as Village
const portOf = (state: GameState): FreePort => villageOf(state).town?.port as FreePort

const withPort = (state: GameState, change: Partial<FreePort>): GameState => {
  const village = villageOf(state)
  if (!village.town) throw new Error('No town')
  const port = { ...portOf(state), ...change }
  return {
    ...state,
    island: { ...islandOf(state), village: { ...village, town: { ...village.town, port } } },
  }
}

const allBuilt = { school: built, bank: built, fort: built }

const inPort = (secrecy = quiet()): GameState => foundPort(ashore(FREE_PORT_LEVEL, secrecy))

const reloaded = (state: GameState, spoil?: (raw: string) => string): GameState | undefined => {
  const kept = new Map<string, string>()
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
  saveGame(storage, state)
  if (spoil) for (const [key, value] of kept) kept.set(key, spoil(value))
  return loadGame(storage) ?? undefined
}

describe('founding the port', () => {
  it('waits for the captain to be known', () => {
    const early = ashore(FREE_PORT_LEVEL - 1)
    expect(canFoundPort(early)).toBe(false)
    expect(foundPort(early)).toBe(early)
    expect(islandTasks(early).some(({ kind }) => kind === 'level')).toBe(true)
  })

  it('is asked for in a letter and set as the task', () => {
    expect(letterHere({ ...ashore(), location: { kind: 'port', portId: 'lisbon' } })).toBe('port')
    expect(islandTasks(ashore())[0]).toMatchObject({ kind: 'port' })
  })

  it('brings homes, storehouses and three buildings', () => {
    const state = inPort()
    expect(ageOf(islandOf(state))).toBe(3)
    expect(homesOf(villageOf(state))).toBe(FREE_PORT_PEOPLE)
    expect(grainRoom(islandOf(state))).toBe(FREE_PORT_GRAIN_ROOM)
    expect(buildingsNow(islandOf(state))).toEqual(FREE_PORT_BUILDING_IDS)
    expect(goalsOf(villageOf(state)).map(({ id, need }) => [id, need])).toEqual([
      ['buildings', 3],
      ['people', FREE_PORT_PEOPLE],
    ])
    expect(state.career.xp).toBeGreaterThan(ashore().career.xp)
    expect(foundPort(state)).toBe(state)
  })

  it('needs less bread from the sea for each of its people', () => {
    expect(dailyGrain(islandOf(inPort()))).toBeLessThan(dailyGrain(islandOf(ashore())))
  })

  it('draws bigger groups of settlers', () => {
    const sizes = Array.from({ length: 200 }, (_, i) => {
      const state = { ...inPort(), day: TODAY + i }
      return settlersHere({ ...state, location: { kind: 'port', portId: 'lisbon' } })?.count
    }).filter((count) => count !== undefined)
    expect(sizes.length).toBeGreaterThan(0)
    for (const size of sizes) {
      expect(size).toBeGreaterThanOrEqual(FREE_PORT_SETTLERS_SIZE.min)
      expect(size).toBeLessThanOrEqual(FREE_PORT_SETTLERS_SIZE.max)
    }
  })
})

describe('building in the port', () => {
  it.each(FREE_PORT_BUILDING_IDS)('raises the %s from what is brought', (id) => {
    let state = inPort()
    for (const { goodId, units } of BUILDINGS[id].needs)
      state = {
        ...state,
        player: {
          ...state.player,
          cargo: { ...state.player.cargo, [goodId]: { quantity: units, averageCost: 1 } },
        },
      }
    state = giveToBuilding(state, id)
    for (let day = 0; day <= BUILDINGS[id].days; day++) state = advanceDay(state)
    expect(isBuilt(islandOf(state), id)).toBe(true)
  })
})

describe('foreign merchants in the port', () => {
  const visits = (isPort: boolean) => {
    let secrecy = quiet({ level: 40, merchantOn: TODAY })
    let most = 0
    let came = 0
    for (let day = TODAY + 1; day <= TODAY + 200; day++) {
      secrecy = {
        ...advanceSecrecy(secrecy, { day, foundedOn: 300, isPort }).secrecy,
        level: 40,
      }
      const now = merchantsOf(secrecy)
      most = Math.max(most, now.length)
      came += now.filter(({ merchant }) => merchant.cameOn === day).length
      for (const { merchant } of now)
        expect(day - merchant.cameOn).toBeLessThan(FREE_PORT_MERCHANT_STAY_DAYS)
    }
    return { most, came }
  }

  it('come more often than to a small town, and never more than two at once', () => {
    const town = visits(false)
    const port = visits(true)
    expect(town.most).toBe(1)
    expect(port.most).toBeLessThanOrEqual(2)
    expect(port.came).toBeGreaterThan(town.came)
  })

  it('give away less of a port than of a small town', () => {
    const lossOf = (isPort: boolean) => {
      const day = TODAY + 30
      const before = quiet({ level: 40, merchantOn: TODAY })
      const { log } = advanceSecrecy(before, { day, foundedOn: 300, isPort }).secrecy
      return log.find(({ reason }) => reason === 'merchant')?.change
    }
    expect(lossOf(false)).toBe(-MERCHANT_LOSS)
    expect(lossOf(true)).toBe(-FREE_PORT_MERCHANT_LOSS)
  })

  it('lie two at a time once the harbour is known', () => {
    let secrecy = quiet({ level: 5, merchantOn: TODAY })
    let most = 0
    for (let day = TODAY + 1; day <= TODAY + 60; day++) {
      secrecy = advanceSecrecy(secrecy, {
        day,
        foundedOn: 300,
        isPort: true,
      }).secrecy
      most = Math.max(most, merchantsOf(secrecy).length)
    }
    expect(most).toBe(2)
  })

  it('sell each from their own berth', () => {
    const merchant = { cameOn: 398, goodId: 'silver', units: 4 } as const
    const other = { cameOn: 399, goodId: 'silk', units: 3 } as const
    const state = inPort(quiet({ merchant, otherMerchant: other }))
    expect(merchantOffers(state).map(({ berth }) => berth)).toEqual(['merchant', 'otherMerchant'])
    const after = buyFromMerchant(state, 'otherMerchant')
    expect(after.player.cargo.silk.quantity).toBe(3)
    expect(after.player.cargo.silver.quantity).toBe(0)
    expect(villageOf(after).town?.secrecy?.merchant?.units).toBe(4)
  })

  it('leave mooring fees, handed over once on landing', () => {
    const waiting = withPort(inPort(), { dues: 2 * MOORING_FEE })
    expect(newsOf(islandOf(waiting))).toContainEqual(
      expect.objectContaining({ kind: 'dues', gold: 2 * MOORING_FEE }),
    )
    const { state: landed } = landOnIsland(waiting)
    expect(landed.player.gold).toBe(waiting.player.gold + 2 * MOORING_FEE)
    expect(portOf(landed).dues).toBeUndefined()
    expect(landOnIsland(landed).state.player.gold).toBe(landed.player.gold)
  })
})

describe("the island's bank", () => {
  const { bank, player } = { ...ashore() }

  it('takes money in and gives it back any day', () => {
    const put = moveHome(bank, player, 5000)
    if (!put.ok) throw new Error(put.error)
    expect(homeSavings(put.bank)).toBe(5000)
    expect(put.player.gold).toBe(player.gold - 5000)
    const drawn = moveHome(put.bank, put.player, -5000)
    if (!drawn.ok) throw new Error(drawn.error)
    expect(drawn.player.gold).toBe(player.gold)
    expect(drawn.bank.home).toBeUndefined()
  })

  it('refuses more than there is', () => {
    expect(moveHome(bank, player, player.gold + 1).ok).toBe(false)
    expect(moveHome(bank, player, -1).ok).toBe(false)
    expect(moveHome(bank, player, 0.5).ok).toBe(false)
  })

  it('grows by its share in a year', () => {
    let grown = { ...bank, home: 10_000 }
    for (let day = 1; day <= 365; day++) grown = { ...grown, ...advanceBank(grown, day).bank }
    expect(homeSavings(grown) / 10_000 - 1).toBeCloseTo(HOME_BANK_RATE, 2)
  })

  it('opens only once it is built', () => {
    const state = inPort()
    expect(moveSavings(state, 1000)).toBe(state)
    const open = moveSavings(withPort(state, { sites: allBuilt }), 1000)
    expect(homeSavings(open.bank)).toBe(1000)
  })
})

describe('the fort', () => {
  it('keeps a raid to a quarter', () => {
    const state = inPort()
    expect(raidShare(islandOf(state))).toBe(1 / 2)
    expect(raidShare(islandOf(withPort(state, { sites: allBuilt })))).toBe(1 / 4)
  })

  const setup: LiveSetup = {
    foe: 'widows-lot',
    isHarbour: true,
    ship: { type: 'fluyt', hull: 110, cannons: 8 },
    sailors: 30,
    speed: 100,
    charges: 40,
    seed: 5,
  }

  it('stands in the harbour only when it is built, and fires at what comes near', () => {
    expect(startLive(setup).fort).toBeUndefined()
    const start = startLive({ ...setup, hasFort: true })
    const { fort, them } = start
    if (!fort) throw new Error('No fort')
    expect(Math.hypot(them.x - fort.x, them.y - fort.y)).toBeGreaterThan(FORT_RANGE)
    expect(stepLive(start, { rudder: 0 }, 0.05).balls).toHaveLength(0)
    const near = { ...start, them: { ...them, x: fort.x + 150, y: fort.y } }
    const fired = stepLive(near, { rudder: 0 }, 0.05)
    expect(fired.balls.length).toBeGreaterThanOrEqual(FORT_GUNS)
    expect(fired.fort?.reload).toBe(FORT_RELOAD_SECONDS)
  })
})

describe('saves', () => {
  it('keep the port, both merchants and the savings', () => {
    const merchant = { cameOn: 398, goodId: 'silver', units: 4 } as const
    const state = moveSavings(
      withPort(inPort(quiet({ merchant, otherMerchant: merchant })), { sites: allBuilt, dues: 60 }),
      1000,
    )
    const back = reloaded(state)
    expect(back?.island).toEqual(state.island)
    expect(back?.bank).toEqual(state.bank)
  })

  it('fall back to the small town when the port is damaged', () => {
    const back = reloaded(inPort(), (raw) => raw.replace('"school":', '"scool":'))
    expect(back?.island?.village?.town).toBeDefined()
    expect(back?.island?.village?.town?.port).toBeUndefined()
  })

  it('from before the port open unchanged', () => {
    const state = ashore()
    expect(reloaded(state)?.island).toEqual(state.island)
  })
})

it('gives every new port empty sites', () => {
  expect(createFreePort(7)).toEqual({
    foundedOn: 7,
    sites: { school: { given: {} }, bank: { given: {} }, fort: { given: {} } },
    saldana: createSaldana(7),
  })
})
