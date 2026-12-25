import { describe, expect, it } from 'vitest'
import { ISLAND_POSITION } from '../src/data/island.ts'
import {
  KRUK_DAYS,
  PARLEY_DAYS,
  PIETER_BRANDY,
  RAID_HALT_DAYS,
  RAID_PAUSE_DAYS,
  RAID_WARNING_DAYS,
  TRIBUTE_DAYS,
  TRIBUTE_PRICE,
  TRIBUTE_STEP,
} from '../src/data/raiders.ts'
import { NPC_IDS } from '../src/data/fleet.ts'
import type { BattleEnd, Encounter } from '../src/engine/battle.ts'
import { advanceIsland, createIsland, newsOf, type Island } from '../src/engine/island.ts'
import {
  advanceRaiders,
  krukEscorts,
  NO_RAIDERS,
  prowlChance,
  withAnswer,
  withBattle,
  withXebecBeaten,
  type Raiders,
} from '../src/engine/raiders.ts'
import type { Secrecy } from '../src/engine/secrecy.ts'
import { createTown, createVillage } from '../src/engine/village.ts'
import {
  advanceDay,
  closeEncounter,
  createGame,
  fightEncounter,
  finishLiveBattle,
  fleeEncounter,
  passDay,
  sailDay,
  setCourse,
  type GameState,
} from '../src/state/game.ts'
import { islandTasks } from '../src/state/islandTask.ts'
import {
  answerKruk,
  answersNow,
  buyPlunder,
  canPayPieter,
  isPieterAsking,
  payPieter,
  plunderOffer,
  raidersNow,
} from '../src/state/raiders.ts'
import { loadGame, saveGame } from '../src/state/save.ts'

const FOUNDED = 300
const built = { given: {}, builtOn: 5 }

const secrecy = (level: number, change: Partial<Secrecy> = {}): Secrecy => ({
  level,
  log: [],
  // Nobody else calls while the pirates are looked at.
  merchantOn: 1e6,
  crowdOn: 1e6,
  ...change,
})

const met: Raiders = { cameOn: 380, isWaiting: true, calmUntil: 410 }

const run = (raiders: Raiders, days: number, level = 90, from = FOUNDED): Raiders => {
  let now = raiders
  for (let day = from + 1; day <= from + days; day++)
    now = advanceRaiders(now, { day, foundedOn: FOUNDED, secrecy: secrecy(level) })
  return now
}

const ashore = (raiders?: Raiders, level = 90): GameState => {
  const start = createGame(5, { startPort: 'lisbon' })
  const town = {
    ...createTown(FOUNDED),
    sites: { hospital: { given: { wood: 30, glass: 10 } }, shipyard: built, lighthouse: built },
    secrecy: secrecy(level, { lamp: { state: 'lit', since: 399 } }),
    ...(raiders && { raiders }),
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
        catch: 9,
        requests: [110, 120, 130, 140, 150],
        boat: { day: 130, choice: 'stay' },
        town,
      },
    },
  }
}

const withBrandy = (state: GameState, quantity: number): GameState => ({
  ...state,
  player: {
    ...state.player,
    cargo: { ...state.player.cargo, brandy: { quantity, averageCost: 100 } },
  },
})

/** Fights Kruk to this end and reads the card. */
const fought = (
  state: GameState,
  end: BattleEnd,
  escorts?: Encounter['escortFates'],
): GameState => {
  const fight = fightEncounter(answerKruk(state, 'refused'))
  if (!fight.ok) throw new Error('No fight')
  const over = finishLiveBattle(fight.state, {
    end,
    hull: 20,
    sailors: 8,
    chargesUsed: 0,
    enemy: { hull: 10, cannons: 4, sailors: 5, rigging: 1 },
    seconds: 60,
    ...(escorts && { escorts, escortHulls: escorts.map(() => 0) }),
  })
  if (!over.ok) throw new Error('No end')
  return closeEncounter(over.state)
}

describe('Kruk', () => {
  it('comes once the secret slips, or after two months', () => {
    expect(run(NO_RAIDERS, 1, 75).cameOn).toBeUndefined()
    expect(run(NO_RAIDERS, 1, 74)).toMatchObject({ cameOn: FOUNDED + 1, isWaiting: true })
    expect(run(NO_RAIDERS, KRUK_DAYS - 1).cameOn).toBeUndefined()
    expect(run(NO_RAIDERS, KRUK_DAYS).cameOn).toBe(FOUNDED + KRUK_DAYS)
  })

  it('is never part of the world fleet', () => {
    expect(NPC_IDS).not.toContain('widows-lot')
    expect(createGame(1).fleet.some(({ id }) => id === 'wet-nail')).toBe(false)
  })

  it('waits a month for the answer, is a task on the map, and takes silence for a refusal', () => {
    expect(islandTasks(ashore(met))[0]).toEqual({ kind: 'kruk', days: 10 })
    expect(run(met, 9, 90, 400)).toEqual(met)
    const tired = run(met, 10, 90, 400)
    expect(tired.isWaiting).toBeUndefined()
    expect(tired.raidOn).toBe(410 + RAID_WARNING_DAYS)
    expect(answersNow(ashore(tired))).toEqual(['harbour', 'tribute', 'refused'])
  })

  it('takes gold for four months of peace, and asks more the next time', () => {
    const paid = answerKruk(ashore(met), 'tribute')
    expect(paid.player.gold).toBe(20_000 - TRIBUTE_PRICE)
    const bought = raidersNow(paid)
    if (!bought) throw new Error('No raiders')
    expect(run(bought, TRIBUTE_DAYS - 1, 5, 400).isWaiting).toBeUndefined()
    const back = run(bought, TRIBUTE_DAYS, 5, 400)
    expect(back.isWaiting).toBe(true)
    const again = answerKruk({ ...ashore(back), day: 520 }, 'tribute')
    expect(again.player.gold).toBe(20_000 - TRIBUTE_PRICE - TRIBUTE_STEP)
  })

  it('takes nothing from a captain who cannot pay, or is not on the island', () => {
    const state = ashore(met)
    const poor = { ...state, player: { ...state.player, gold: TRIBUTE_PRICE - 1 } }
    expect(answerKruk(poor, 'tribute')).toBe(poor)
    const away: GameState = { ...state, location: { kind: 'port', portId: 'lisbon' } }
    expect(answerKruk(away, 'harbour')).toBe(away)
  })
})

describe('the harbour given', () => {
  const given = withAnswer(met, 'harbour', 400)

  it('brings no raids, but plunder every month', () => {
    const later = run(given, 200, 5, 400)
    expect(later.raidOn).toBeUndefined()
    expect(run(given, 9, 5, 400).plunder).toBeUndefined()
    expect(run(given, 10, 5, 400).plunder?.cameOn).toBe(410)
    expect(later.plunder?.cameOn).toBe(590)
    const state = ashore(run(given, 10, 5, 400))
    const offer = plunderOffer(state)
    const bought = buyPlunder(state)
    expect(offer?.canBuy).toBeGreaterThan(0)
    expect(plunderOffer(bought)?.units).toBe((offer?.units ?? 0) - (offer?.canBuy ?? 0))
  })

  it('costs a good name a mark a month, and makes no bad one worse', () => {
    const state = { ...ashore(given), day: 429, reputation: { spain: 5, england: -4, venice: 0 } }
    const next = advanceDay(state)
    expect(next.reputation).toMatchObject({ spain: 4, england: -4, venice: 0 })
    expect(advanceDay(next).reputation).toMatchObject({ spain: 4 })
  })

  it('can be taken back, by battle', () => {
    expect(answersNow(ashore(given))).toEqual(['refused'])
    const back = raidersNow(fought(ashore(given), 'sunk', ['sunk']))
    expect(back?.answer?.choice).toBe('refused')
  })
})

describe('the battle in the harbour', () => {
  it('is against two ships, and can still be called off', () => {
    const state = ashore(met)
    const ready = answerKruk(state, 'refused')
    expect(ready.encounter).toMatchObject({ foe: 'widows-lot', harbour: true })
    expect(ready.encounter?.escorts).toHaveLength(1)
    const back = fleeEncounter(ready)
    expect(back.ok && back.state).toEqual(state)
  })

  it.each(['sunk', 'captured', 'withdrew'] as const)('is held when Kruk is %s', (end) => {
    const before = ashore(met)
    const after = fought(before, end, ['sunk'])
    const raiders = raidersNow(after)
    expect(raiders).toMatchObject({ heldOn: 400, calmUntil: 400 + RAID_PAUSE_DAYS })
    expect(raiders?.raidOn).toBeUndefined()
    expect(raiders?.isWaiting).toBeUndefined()
    expect(after.career.xp).toBeGreaterThan(before.career.xp)
    expect(after.encounter).toBeUndefined()
  })

  it.each(['beaten', 'escaped'] as const)(
    'is lost when the captain is %s: a raid follows',
    (end) => {
      const after = fought(ashore(met), end)
      expect(raidersNow(after)?.raidOn).toBe(400 + RAID_WARNING_DAYS)
      expect(after.island?.grain).toBe(150)
      expect(islandTasks(after)[0]).toEqual({ kind: 'raid', days: RAID_WARNING_DAYS })
      // A second defeat lets the pirates in at once.
      const again = fought(after, end)
      expect(raidersNow(again)?.raidOn).toBeUndefined()
      expect(again.island?.grain).toBe(75)
    },
  )
})

describe('Crooked Pieter', () => {
  it('wants his brandy, and then leaves the frigate alone in the harbour', () => {
    const state = ashore(met)
    expect(isPieterAsking(state)).toBe(true)
    expect(canPayPieter(withBrandy(state, PIETER_BRANDY - 1))).toBe(false)
    const paid = payPieter(withBrandy(state, PIETER_BRANDY + 2))
    expect(paid.player.cargo.brandy.quantity).toBe(2)
    expect(isPieterAsking(paid)).toBe(false)
    expect(answerKruk(paid, 'refused').encounter?.escorts).toBeUndefined()
  })

  it('goes back to his own if the battle comes first', () => {
    const after = fought(ashore(met), 'withdrew')
    expect(raidersNow(after)?.pieter?.state).toBe('left')
    expect(isPieterAsking(after)).toBe(false)
    expect(payPieter(withBrandy(after, 50))).toEqual(withBrandy(after, 50))
  })
})

describe('a raid', () => {
  const calm = withBattle({ ...met, calmUntil: 0 }, 400, true)

  it('is planned only against a harbour all know, after a long pause', () => {
    expect(run(calm, 300, 30, 400).raidOn).toBeUndefined()
    expect(run(calm, RAID_PAUSE_DAYS - 1, 5, 400).raidOn).toBeUndefined()
    expect(run(calm, RAID_PAUSE_DAYS, 5, 400).raidOn).toBe(
      400 + RAID_PAUSE_DAYS + RAID_WARNING_DAYS,
    )
    expect(run({ ...met, calmUntil: 400 + PARLEY_DAYS }, PARLEY_DAYS, 5, 400).raidOn).toBeDefined()
  })

  const raided = (): { before: Island; after: Island } => {
    const { island } = ashore({ ...met, raidOn: 401 })
    if (!island) throw new Error('No island')
    return { before: island, after: advanceIsland(island, 401) }
  }

  it('takes half of goods and grain, and nobody dies', () => {
    const { before, after } = raided()
    expect(after.grain).toBeLessThan(before.grain * 0.51)
    expect(after.grain).toBeGreaterThan(before.grain * 0.48)
    expect(after.village?.people).toBe(before.village?.people)
    expect(after.village?.catch).toBe(5)
    expect(after.village?.town?.sites.hospital.given).toEqual({ wood: 15, glass: 5 })
    expect(after.village?.town?.sites.shipyard).toEqual(built)
    expect(newsOf(after)).toContainEqual({ kind: 'raid', day: 401, grain: 74, goods: 25 })
  })

  it('stops the building for twenty days', () => {
    const { after } = raided()
    const { village } = after
    if (!village?.town) throw new Error('No town')
    const sites = { ...village.town.sites, hospital: { given: {}, daysLeft: 5 } }
    let island: Island = {
      ...after,
      village: { ...village, town: { ...village.town, sites } },
    }
    const left = () => island.village?.town?.sites.hospital.daysLeft
    for (let day = 402; day <= 401 + RAID_HALT_DAYS; day++) island = advanceIsland(island, day)
    expect(left()).toBe(5)
    expect(advanceIsland(island, 402 + RAID_HALT_DAYS).village?.town?.sites.hospital.daysLeft).toBe(
      4,
    )
  })

  it('is called off for gold', () => {
    const paid = answerKruk(ashore({ ...met, raidOn: 401 }), 'tribute')
    expect(passDay(paid).state.island?.grain).toBeGreaterThan(149)
  })
})

describe('the xebec near the island', () => {
  const watched = secrecy(30, { lamp: { state: 'dark', since: 1 } })

  it('lies in wait once the island is sought, less often past a watch', () => {
    expect(prowlChance(met, secrecy(60), 400)).toBe(0)
    expect(prowlChance(NO_RAIDERS, secrecy(30), 400)).toBe(0)
    expect(prowlChance(met, watched, 400)).toBe(prowlChance(met, secrecy(30), 400) / 2)
  })

  it('leaves friends and those who paid alone, and stays away once beaten', () => {
    expect(prowlChance(withAnswer(met, 'harbour', 400), secrecy(5), 401)).toBe(0)
    expect(prowlChance(withAnswer(met, 'tribute', 400), secrecy(5), 401)).toBe(0)
    const beaten = withXebecBeaten(met, 400)
    expect(prowlChance(beaten, secrecy(5), 401)).toBe(0)
    expect(krukEscorts(beaten, 401)).toEqual([])
    expect(krukEscorts(beaten, 490)).toHaveLength(1)
  })

  it('comes upon a ship at sea there, and nowhere else', () => {
    const meets = (level: number): number => {
      let count = 0
      for (let seed = 0; seed < 60; seed++) {
        const from = { lat: ISLAND_POSITION.lat + 1, lon: ISLAND_POSITION.lon }
        const state: GameState = {
          ...ashore(met, level),
          quietUntil: 0,
          fleet: [],
          rngState: seed * 7919,
          location: { kind: 'sea', at: from },
        }
        const course = setCourse(state, { kind: 'port', portId: 'lisbon' })
        if (!course.ok) throw new Error('No course')
        if (sailDay(course.state).state.encounter?.foe === 'wet-nail') count++
      }
      return count
    }
    expect(meets(90)).toBe(0)
    const met30 = meets(30)
    expect(met30).toBeGreaterThan(3)
    expect(met30).toBeLessThan(25)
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

  it('keep the pirates whole', () => {
    const raiders = raidersNow(fought(ashore(met), 'beaten'))
    expect(raiders && reload(ashore(raiders))?.island?.village?.town?.raiders).toEqual(raiders)
  })

  it('open a town from before the pirates, who then come', () => {
    const loaded = reload(ashore())
    expect(loaded && raidersNow(loaded)).toEqual(NO_RAIDERS)
    expect(loaded && raidersNow(advanceDay(loaded))?.cameOn).toBe(401)
  })

  it('lose only damaged pirates, not the secret or the town', () => {
    const loaded = reload(ashore({ calmUntil: Number.NaN }, 61))
    expect(loaded?.island?.village?.town?.raiders).toBeUndefined()
    expect(loaded?.island?.village?.town?.secrecy?.level).toBe(61)
  })
})
