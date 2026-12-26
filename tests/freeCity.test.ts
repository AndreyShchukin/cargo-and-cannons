import { describe, expect, it } from 'vitest'
import {
  COIN_LOSS,
  CROWN_IDS,
  FLAG_LOSS,
  FREE_CITY_FOUNDING_XP,
  FREE_CITY_GRAIN_ROOM,
  FREE_CITY_LEVEL,
  FREE_CITY_PEOPLE,
  FREE_CITY_SETTLERS_SIZE,
  MINT_MOORING_FEE,
  SEAL_GIFTS,
  SEAL_STANDING,
  SEAL_XP,
  SEALS_NEEDED,
  type CrownId,
} from '../src/data/freeCity.ts'
import { FREE_PORT_PEOPLE, MOORING_FEE } from '../src/data/freePort.ts'
import { GOODS } from '../src/data/goods.ts'
import { BUILDINGS, CITY_BUILDING_IDS, ISLAND_POSITION } from '../src/data/island.ts'
import { goodRole, OPEN_PORT_IDS, type PortId } from '../src/data/ports.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { TOWN_REQUESTS } from '../src/data/town.ts'
import { xpForLevel } from '../src/engine/career.ts'
import {
  ageOf,
  buildingsNow,
  createIsland,
  dailyGrain,
  grainRoom,
  isBuilt,
  newsOf,
  type Island,
} from '../src/engine/island.ts'
import { createSecrecy, merchantsOf, type Secrecy } from '../src/engine/secrecy.ts'
import {
  cityOf,
  createFreePort,
  createTown,
  createVillage,
  homesOf,
  mooringFee,
  secrecyOf,
  type FreeCity,
  type Village,
} from '../src/engine/village.ts'
import {
  getSeal,
  hasAllSeals,
  isBellReady,
  isCityAhead,
  isUnderCityFlag,
  letterForPort,
  sealsOf,
  writeToCrown,
} from '../src/state/freeCity.ts'
import { advanceDay, createGame, type GameState } from '../src/state/game.ts'
import { giveToBuilding, letterHere } from '../src/state/island.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import { loadGame, saveGame } from '../src/state/save.ts'
import { canFoundCity, foundCity, settlersHere } from '../src/state/village.ts'

const built = { given: {}, builtOn: 5 }
const allBuilt = { hall: built, mint: built, guardship: built }
const TODAY = 700

/** A secret nobody touches unless the test does. */
const quiet: Secrecy = {
  ...createSecrecy('stay'),
  level: 60,
  lamp: { state: 'dark', since: 350 },
  merchantOn: 1e6,
  crowdOn: 1e6,
}

/** A captain ashore in a port with everything a free city needs. */
const ashore = (level = FREE_CITY_LEVEL): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  return {
    ...start,
    quietUntil: 1e9,
    day: TODAY,
    career: { ...start.career, xp: xpForLevel(level) },
    location: { kind: 'sea', at: ISLAND_POSITION },
    island: {
      ...createIsland(),
      landedOn: 3,
      visitedOn: 690,
      grain: 250,
      letterRead: true,
      nameLetterRead: true,
      townLetterRead: true,
      sites: { well: built, store: built, garden: built },
      winter: { endedOn: 93, hungryDays: 0 },
      village: {
        ...createVillage('Дзвін', 100, FREE_PORT_PEOPLE),
        sites: { market: built, tavern: built, workshop: built },
        requests: Array.from({ length: TOWN_REQUESTS.length }, (_, i) => 110 + i * 20),
        boat: { day: 130, choice: 'stay' },
        town: {
          ...createTown(300),
          secrecy: quiet,
          raiders: { cameOn: 310, calmUntil: 1e6 },
          sites: { hospital: built, shipyard: built, lighthouse: built },
          port: { ...createFreePort(500), sites: { school: built, bank: built, fort: built } },
        },
      },
    },
  }
}

const islandOf = (state: GameState): Island => state.island as Island
const villageOf = (state: GameState): Village => islandOf(state).village as Village
const cityIn = (state: GameState): FreeCity => cityOf(villageOf(state)) as FreeCity

const inCity = (change: Partial<FreeCity> = {}, people?: number): GameState => {
  const state = foundCity(ashore())
  const village = villageOf(state)
  const { town } = village
  if (!town?.port) throw new Error('No port')
  const port = { ...town.port, city: { ...cityIn(state), ...change } }
  return {
    ...state,
    island: {
      ...islandOf(state),
      village: { ...village, people: people ?? village.people, town: { ...town, port } },
    },
  }
}

const portOfCrown = (crown: CrownId): PortId =>
  OPEN_PORT_IDS.find((id) => PORT_STATE[id] === crown) as PortId

/** The captain at the crown's port, with this much good name and of its gift. */
const atChancery = (
  state: GameState,
  crown: CrownId,
  standing = SEAL_STANDING,
  units = SEAL_GIFTS[crown].units,
): GameState => {
  const { goodId } = SEAL_GIFTS[crown]
  return {
    ...state,
    location: { kind: 'port', portId: portOfCrown(crown) },
    reputation: { ...state.reputation, [crown]: standing },
    player: {
      ...state.player,
      cargo: { ...state.player.cargo, [goodId]: { quantity: units, averageCost: 50 } },
    },
  }
}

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

describe('founding the free city', () => {
  it('waits for the captain to be known', () => {
    const early = ashore(FREE_CITY_LEVEL - 1)
    expect(canFoundCity(early)).toBe(false)
    expect(foundCity(early)).toBe(early)
    expect(isCityAhead(early)).toBe(true)
    expect(isCityAhead(ashore())).toBe(false)
    expect(islandTasks(early)).toContainEqual(expect.objectContaining({ kind: 'level' }))
  })

  it('is asked for in a letter and set as the task', () => {
    expect(letterHere({ ...ashore(), location: { kind: 'port', portId: 'lisbon' } })).toBe('city')
    expect(islandTasks(ashore())[0]).toMatchObject({ kind: 'city' })
  })

  it('brings homes, storehouses and the three works of the council', () => {
    const before = ashore()
    const state = foundCity(before)
    expect(ageOf(islandOf(state))).toBe(4)
    expect(homesOf(villageOf(state))).toBe(FREE_CITY_PEOPLE)
    expect(grainRoom(islandOf(state))).toBe(FREE_CITY_GRAIN_ROOM)
    expect(dailyGrain(islandOf(state))).toBeLessThan(dailyGrain(islandOf(before)))
    expect(buildingsNow(islandOf(state))).toEqual(CITY_BUILDING_IDS)
    expect(state.career.xp - before.career.xp).toBe(FREE_CITY_FOUNDING_XP)
    expect(foundCity(state)).toBe(state)
  })

  it('can keep ninety days of bread for a full city', () => {
    const full = islandOf(inCity({}, FREE_CITY_PEOPLE))
    expect(grainRoom(full) / dailyGrain(full)).toBeCloseTo(90, 0)
  })

  it('calls bigger parties of settlers', () => {
    const state = foundCity(ashore())
    const sizes = OPEN_PORT_IDS.flatMap((portId) =>
      Array.from({ length: 40 }, (_, i) => {
        const here = { ...state, day: TODAY + i, location: { kind: 'port', portId } as const }
        return settlersHere(here)?.count ?? []
      }).flat(),
    )
    expect(sizes.length).toBeGreaterThan(0)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(FREE_CITY_SETTLERS_SIZE.min)
    expect(Math.max(...sizes)).toBeLessThanOrEqual(FREE_CITY_SETTLERS_SIZE.max)
  })
})

describe('the works of the council', () => {
  it('take their materials in parts', () => {
    const { needs, days } = BUILDINGS.mint
    const cargo = { ...inCity().player.cargo }
    for (const { goodId, units } of needs) cargo[goodId] = { quantity: units, averageCost: 20 }
    const state = inCity()
    const given = giveToBuilding({ ...state, player: { ...state.player, cargo } }, 'mint')
    expect(cityIn(given).sites.mint.daysLeft).toBe(days)
  })

  it('raise the flag and strike the coin at the price of the secret, once', () => {
    const last = { given: {}, daysLeft: 1 }
    const state = inCity({ sites: { hall: last, mint: last, guardship: { given: {} } } })
    expect(isUnderCityFlag(state)).toBe(false)
    expect(mooringFee(villageOf(state))).toBe(MOORING_FEE)
    const next = advanceDay(state)
    expect(isBuilt(islandOf(next), 'hall')).toBe(true)
    expect(isUnderCityFlag(next)).toBe(true)
    expect(mooringFee(villageOf(next))).toBe(MINT_MOORING_FEE)
    const changes = (game: GameState) =>
      secrecyOf(villageOf(game))?.log.filter(({ reason }) => reason === 'flag' || reason === 'coin')
    expect(changes(next)?.map(({ change }) => change)).toEqual([-FLAG_LOSS, -COIN_LOSS])
    expect(changes(advanceDay(next))).toHaveLength(2)
  })

  it('make foreign merchants pay more for the berth', () => {
    const state = inCity({ sites: allBuilt })
    const village = villageOf(state)
    if (!village.town) throw new Error('No town')
    const secrecy = { ...quiet, merchantOn: TODAY - 60 }
    const next = advanceDay({
      ...state,
      island: {
        ...islandOf(state),
        village: { ...village, town: { ...village.town, secrecy } },
      },
    })
    expect(merchantsOf(secrecyOf(villageOf(next)) as Secrecy)).toHaveLength(1)
    expect(villageOf(next).town?.port?.dues).toBe(MINT_MOORING_FEE)
  })

  it('leave the bell ready only in a full city', () => {
    expect(isBellReady(inCity({ sites: allBuilt }))).toBe(false)
    expect(isBellReady(inCity({}, FREE_CITY_PEOPLE))).toBe(false)
    expect(isBellReady(inCity({ sites: allBuilt }, FREE_CITY_PEOPLE))).toBe(true)
  })
})

describe('letters to the crowns', () => {
  it('go to every country with an open port but the king of Spain’s', () => {
    const states = new Set(OPEN_PORT_IDS.map((id) => PORT_STATE[id]))
    for (const crown of CROWN_IDS) expect(states.has(crown)).toBe(true)
    const left = [...states].filter((id) => !CROWN_IDS.some((crown) => crown === id))
    expect(left.sort()).toEqual(['spain', 'spanishNetherlands'])
  })

  it('ask for gifts of like worth that the country does not make itself', () => {
    for (const crown of CROWN_IDS) {
      const { goodId, units } = SEAL_GIFTS[crown]
      const worth = GOODS[goodId].basePrice * units
      expect(worth).toBeGreaterThan(3000)
      expect(worth).toBeLessThan(4000)
      for (const port of OPEN_PORT_IDS.filter((id) => PORT_STATE[id] === crown))
        expect(goodRole(port, goodId), `${port} ${goodId}`).not.toBe('produces')
    }
  })

  it('are written in the town hall, once to each', () => {
    const early = inCity()
    expect(writeToCrown(early, 'england')).toBe(early)
    const state = writeToCrown(inCity({ sites: allBuilt }), 'england')
    expect(cityIn(state).letters).toEqual({ england: { writtenOn: TODAY } })
    expect(writeToCrown(state, 'england')).toBe(state)
  })

  it('are sealed only in that country, for a good name and the gift', () => {
    const state = writeToCrown(inCity({ sites: allBuilt }), 'england')
    expect(letterForPort(atChancery(state, 'france'))).toBeUndefined()
    const stranger = atChancery(state, 'england', SEAL_STANDING - 1)
    expect(getSeal(stranger)).toBe(stranger)
    const emptyHanded = atChancery(state, 'england', SEAL_STANDING, SEAL_GIFTS.england.units - 1)
    expect(getSeal(emptyHanded)).toBe(emptyHanded)

    const welcome = atChancery(state, 'england')
    const sealed = getSeal(welcome)
    expect(cityIn(sealed).letters.england).toEqual({ writtenOn: TODAY, sealedOn: TODAY })
    expect(sealed.player.cargo[SEAL_GIFTS.england.goodId].quantity).toBe(0)
    expect(sealed.career.xp - welcome.career.xp).toBe(SEAL_XP)
    expect(getSeal(sealed)).toBe(sealed)
  })

  it('stay a task until three seals are home, and the island tells of them', () => {
    const tasks = (state: GameState) => islandTasks(state).map(({ kind }) => kind)
    let state = inCity({ sites: allBuilt })
    expect(tasks(state)).toContain('letters')
    const crowns = CROWN_IDS.slice(0, SEALS_NEEDED)
    for (const crown of crowns) state = writeToCrown(state, crown)
    expect(tasks(state).filter((kind) => kind === 'seal')).toHaveLength(SEALS_NEEDED)
    expect(tasks(state)).not.toContain('letters')
    for (const crown of crowns) state = getSeal(atChancery(state, crown))
    expect(sealsOf(cityIn(state))).toEqual(crowns)
    expect(hasAllSeals(cityIn(state))).toBe(true)
    expect(tasks(state)).not.toContain('seal')
    expect(newsOf(islandOf(state)).filter(({ kind }) => kind === 'seal')).toHaveLength(
      SEALS_NEEDED,
    )
  })
})

describe('the save', () => {
  const state = writeToCrown(inCity({ sites: allBuilt }), 'japan')

  it('keeps the city and its letters', () => {
    const back = reloaded(state)
    expect(back && cityIn(back)).toEqual(cityIn(state))
  })

  it('opens a port from before the free city', () => {
    const back = reloaded(ashore())
    expect(back?.island).toEqual(ashore().island)
  })

  it('turns a broken city back into a port', () => {
    const back = reloaded(state, (raw) => raw.replace('"japan":{"writtenOn"', '"atlantis":{"writtenOn"'))
    expect(back && villageOf(back).town?.port).toBeDefined()
    expect(back && cityOf(villageOf(back))).toBeUndefined()
  })
})
