import { describe, expect, it } from 'vitest'
import {
  ACHIEVEMENT_CHAPTER_IDS,
  ACHIEVEMENT_IDS,
  ACHIEVEMENTS,
  achievement,
  achievementsIn,
  FED_DAYS,
  isHidden,
  type AchievementId,
} from '../src/data/achievements.ts'
import { PIRATE_IDS } from '../src/data/battle.ts'
import { NPCS, type NpcId } from '../src/data/fleet.ts'
import { GOOD_IDS } from '../src/data/goods.ts'
import { OPEN_PORT_IDS, PORTS } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { BUILDING_IDS, TOWN_BUILDING_IDS } from '../src/data/island.ts'
import { RELIC_IDS } from '../src/data/relics.ts'
import { STATE_IDS } from '../src/data/states.ts'
import { COLLECTION } from '../src/data/tavernGames.ts'
import { MAX_WORKSHOP_LEVEL } from '../src/data/workshops.ts'
import { startBattle, type Encounter, type EscortFate } from '../src/engine/battle.ts'
import { freePoints } from '../src/engine/career.ts'
import { loansSettled, NO_DEEDS, type Deeds } from '../src/engine/deeds.ts'
import { createBank, type DepositContract, type LoanContract } from '../src/engine/bank.ts'
import { createIsland } from '../src/engine/island.ts'
import { createRng } from '../src/engine/rng.ts'
import { addToLot } from '../src/engine/trade.ts'
import {
  canClaim,
  claimableCount,
  claimAllRewards,
  claimBar,
  claimReward,
  earnedOn,
  isClaimed,
  noteAchievements,
  progressOf,
  waitingRewards,
} from '../src/state/achievements.ts'
import {
  buyGoods,
  createGame,
  finishLiveBattle,
  fleeEncounter,
  passDay,
  sailDay,
  sellGoods,
  setCourse,
  type GameState,
  type LiveOutcome,
} from '../src/state/game.ts'
import { PEOPLE_ARTICLES } from '../src/ui/encyclopedia/people.ts'
import { loadGame, saveGame, type SaveStorage } from '../src/state/save.ts'

/** A game with no pirates about. */
const game = (changes: Partial<GameState> = {}): GameState => ({
  ...createGame(7),
  quietUntil: 1e9,
  ...changes,
})

const withDeeds = (deeds: Partial<Deeds>, state = game()): GameState => ({
  ...state,
  deeds: { ...NO_DEEDS, ...deeds },
})

const FAMOUS = PIRATE_IDS.filter((id) => 'captain' in NPCS[id])

/** A captain who has earned these and taken nothing yet. */
const earner = (ids: readonly AchievementId[], state = game()): GameState =>
  withDeeds({ earned: Object.fromEntries(ids.map((id) => [id, 1])) }, state)

const atSea = (state: GameState): GameState => ({
  ...state,
  location: { kind: 'sea', at: { lat: 38.6, lon: -11 } },
})

const memory = (): SaveStorage => {
  const kept = new Map<string, string>()
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  }
}

describe('the list of achievements', () => {
  it('asks for as many ports and goods as the world has', () => {
    const portsOf = (region: string) =>
      OPEN_PORT_IDS.filter((id) => PORTS[id].region === region).length
    expect(ACHIEVEMENTS.allEurope.goal).toBe(portsOf('europe'))
    expect(ACHIEVEMENTS.newWorld.goal).toBe(portsOf('newWorld'))
    expect(ACHIEVEMENTS.spiceRoute.goal).toBe(portsOf('indian'))
    expect(ACHIEVEMENTS.farEast.goal).toBe(portsOf('farEast'))
    expect(ACHIEVEMENTS.everyHarbour.goal).toBe(OPEN_PORT_IDS.length)
    expect(ACHIEVEMENTS.everyGood.goal).toBe(GOOD_IDS.length)
    expect(ACHIEVEMENTS.masterOfCraft.goal).toBe(MAX_WORKSHOP_LEVEL)
    expect(ACHIEVEMENTS.cabinOfWonders.goal).toBe(RELIC_IDS.length)
    expect(ACHIEVEMENTS.playerOfTheSeas.goal).toBe(COLLECTION.length)
    expect(ACHIEVEMENTS.roofBeforeWinter.goal).toBe(BUILDING_IDS.length)
    expect(ACHIEVEMENTS.lanternInTheFog.goal).toBe(TOWN_BUILDING_IDS.length)
    expect(ACHIEVEMENTS.terrorOfTheSeas.goal).toBe(FAMOUS.length)
  })

  it('says the number it asks for in the words of the task', () => {
    for (const id of ['allEurope', 'newWorld', 'spiceRoute', 'farEast', 'everyHarbour', 'everyGood', 'cabinOfWonders', 'playerOfTheSeas', 'terrorOfTheSeas'] as const)
      expect(ACHIEVEMENTS[id].how).toContain(String(ACHIEVEMENTS[id].goal))
  })

  it('has different names, and nine in each chapter', () => {
    expect(new Set(ACHIEVEMENT_IDS.map((id) => achievement(id).name)).size).toBe(78)
    for (const chapter of ACHIEVEMENT_CHAPTER_IDS)
      expect(achievementsIn(chapter)).toHaveLength(chapter === 'hidden' ? 6 : 9)
  })
})

describe('earning', () => {
  it('gives a new captain nothing', () => {
    expect(noteAchievements(game()).earned).toEqual([])
  })

  it('counts goods and profit of the captain’s own deals', () => {
    const start = game()
    const bought = buyGoods(start, 'salt', 5)
    if (!bought.ok) throw new Error(bought.error)
    expect(bought.state.deeds?.goods).toEqual(['salt'])
    expect(bought.state.deeds?.profit).toBe(0)

    const gift = { ...start.player.cargo, salt: addToLot(start.player.cargo.salt, 5, 0) }
    const sold = sellGoods({ ...start, player: { ...start.player, cargo: gift } }, 'salt', 5)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.state.deeds?.profit).toBeCloseTo(sold.profit)
    expect(noteAchievements(sold.state).earned).toEqual(['firstProfit'])
  })

  it('takes no losses off the profit', () => {
    const start = withDeeds({ profit: 100 })
    const dear = { ...start.player.cargo, salt: addToLot(start.player.cargo.salt, 5, 5000) }
    const sold = sellGoods({ ...start, player: { ...start.player, cargo: dear } }, 'salt', 5)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.profit).toBeLessThan(0)
    expect(sold.state.deeds?.profit).toBe(100)
  })

  it('counts the miles of a voyage, all of them and no more', () => {
    const set = setCourse(game(), { kind: 'port', portId: 'seville' })
    if (!set.ok) throw new Error(set.error)
    const distance = set.state.voyage?.course.path.distance ?? 0
    let state = set.state
    for (let day = 0; day < 60 && state.voyage; day++) state = sailDay(state).state
    expect(state.location).toEqual({ kind: 'port', portId: 'seville' })
    expect(state.deeds?.miles).toBeCloseTo(distance, 5)
  })

  it('notes a fair wind when one comes', () => {
    for (let seed = 1; seed < 200; seed++) {
      const set = setCourse({ ...game(), rngState: seed }, { kind: 'port', portId: 'seville' })
      if (!set.ok) throw new Error(set.error)
      const day = sailDay(set.state)
      const isFair = day.event?.kind === 'fair-wind'
      expect(day.state.deeds?.fairWinds).toBe(isFair ? 1 : 0)
      if (isFair) return expect(noteAchievements(day.state).earned).toContain('fairWind')
    }
    throw new Error('no fair wind in 200 tries')
  })

  it('sees a great hold leave port full, and a small or slack one not', () => {
    const leave = (holdCapacity: number, units: number) => {
      const { player } = game()
      const cargo = { ...player.cargo, salt: addToLot(player.cargo.salt, units, units) }
      const set = setCourse(game({ player: { ...player, holdCapacity, cargo } }), {
        kind: 'port',
        portId: 'seville',
      })
      if (!set.ok) throw new Error(set.error)
      return set.state.deeds?.fullHolds ?? 0
    }
    expect(leave(200, 200)).toBe(1)
    expect(leave(200, 199)).toBe(0)
    expect(leave(100, 100)).toBe(0)
  })

  it('counts loans repaid in time and not on the spot', () => {
    const loan: LoanContract = {
      kind: 'loan',
      id: 1,
      port: 'genoa',
      principal: 1000,
      rate: 0.1,
      signed: 10,
      ends: 100,
      owed: 1000,
    }
    const before = { ...createBank(), contracts: [loan] }
    const after = createBank()
    expect(loansSettled(before, after, 50)).toBe(1)
    expect(loansSettled(before, before, 50)).toBe(0)
    expect(loansSettled(before, after, 12)).toBe(0)
    expect(loansSettled(before, after, 101)).toBe(0)
    const small = { ...before, contracts: [{ ...loan, principal: 999, owed: 999 }] }
    expect(loansSettled(small, after, 50)).toBe(0)
  })

  it('counts deposits that reach their term, small ones aside', () => {
    const matured = (principal: number) => {
      const deposit: DepositContract = {
        kind: 'deposit',
        id: 1,
        port: 'genoa',
        principal,
        rate: 0.05,
        signed: 1,
        ends: 91,
      }
      const bank = { ...createBank(), contracts: [deposit] }
      return passDay(game({ day: 90, bank })).state.deeds?.deposits ?? 0
    }
    expect(matured(1000)).toBe(1)
    expect(matured(999)).toBe(0)
  })

  it('credits an older save with what it already shows', () => {
    const { career, ship } = game()
    const old = game({
      day: 400,
      career: { ...career, ports: OPEN_PORT_IDS },
      ship: { ...ship, type: 'galleon', cannons: 20 },
      licenceUntil: 100,
    })
    const { state, earned } = noteAchievements(old)
    expect(earned).toEqual(
      expect.arrayContaining(['threePorts', 'everyHarbour', 'newShip', 'royalPatent', 'gunDeck', 'licence']),
    )
    expect(earned).not.toContain('firstProfit')
    expect(earnedOn(state, 'everyHarbour')).toBe(400)
    expect(noteAchievements(state).earned).toEqual([])
  })

  it('keeps what was earned after the money is gone, and does not count borrowed money', () => {
    const { player } = game()
    const rich = noteAchievements(game({ player: { ...player, gold: 1_000_000 } })).state
    expect(earnedOn(rich, 'halfMillion')).toBeDefined()
    const spent = noteAchievements({ ...rich, player: { ...player, gold: 0 } }).state
    expect(earnedOn(spent, 'halfMillion')).toBeDefined()

    const loan: LoanContract = { kind: 'loan', id: 1, port: 'genoa', principal: 1000, rate: 0.1, signed: 1, ends: 90, owed: 1000 }
    const borrower = game({
      player: { ...player, gold: 1_000_000 },
      bank: { ...createBank(), contracts: [loan] },
    })
    expect(progressOf(borrower, 'halfMillion')).toBe(999_000)
  })

  it('remembers every type of ship commanded', () => {
    const { ship } = game()
    const first = noteAchievements(game({ ship: { ...ship, type: 'caravel' } })).state
    const second = noteAchievements({ ...first, ship: { ...ship, type: 'fluyt' } }).state
    expect(second.deeds?.ships).toEqual(['caravel', 'fluyt'])
    expect(progressOf(second, 'tenHelms')).toBe(3)
  })
})

describe('taking the reward', () => {
  it('pays ducats and experience anywhere, and only once', () => {
    const state = atSea(earner(['firstProfit', 'threePorts']))
    const paid = claimReward(claimReward(state, 'firstProfit'), 'threePorts')
    expect(paid.player.gold).toBe(state.player.gold + 150)
    expect(paid.career.xp).toBe(state.career.xp + 100)
    expect(claimReward(paid, 'firstProfit')).toBe(paid)
    expect(waitingRewards(paid)).toEqual([])
  })

  it('pays nothing that was not earned', () => {
    const state = game()
    expect(claimReward(state, 'million')).toBe(state)
  })

  it('hands goods over only in port and only into free room', () => {
    const state = earner(['fullHold'])
    expect(claimBar(atSea(state), ACHIEVEMENTS.fullHold.reward)).toEqual({ kind: 'at-sea' })
    const { player } = state
    const crammed = {
      ...state,
      player: { ...player, cargo: { ...player.cargo, salt: addToLot(player.cargo.salt, player.holdCapacity - 20, 0) } },
    }
    expect(claimBar(crammed, ACHIEVEMENTS.fullHold.reward)).toEqual({ kind: 'no-hold', short: 5 })
    expect(claimReward(crammed, 'fullHold')).toBe(crammed)
    expect(claimReward(state, 'fullHold').player.cargo.wine.quantity).toBe(25)
  })

  it('gives cannons into empty gun ports, and barrels to any ship', () => {
    const both = earner(['gunDeck', 'fairWind'])
    expect(SHIP_TYPES[both.ship.type].gunPorts).toBeLessThan(3)
    expect(canClaim(both, 'gunDeck')).toBe(false)
    const armed = { ...both, ship: { ...both.ship, type: 'frigate' as const, cannons: 20 } }
    expect(claimReward(armed, 'gunDeck').ship.cannons).toBe(23)
    expect(claimReward(both, 'fairWind').stores.provisions).toBe(both.stores.provisions + 500)
  })

  it('gives a skill point with the last harbour', () => {
    const state = earner(['everyHarbour'], game({ career: { xp: 5_000_000, skills: [] } }))
    expect(freePoints(claimReward(state, 'everyHarbour').career)).toBe(freePoints(state.career) + 1)
  })

  it('takes all there is room for, and says beforehand how many', () => {
    const { player } = game()
    const state = earner(['firstProfit', 'fullHold', 'workshop'], game({ player: { ...player, holdCapacity: 30 } }))
    expect(claimableCount(state)).toBe(2)
    const paid = claimAllRewards(state)
    expect(isClaimed(paid, 'firstProfit')).toBe(true)
    expect(isClaimed(paid, 'fullHold')).toBe(true)
    expect(waitingRewards(paid)).toEqual(['workshop'])
  })
})

describe('battles', () => {
  type Fight = Partial<LiveOutcome> & { encounter?: Partial<Encounter>; from?: GameState }

  const fight = ({ encounter = {}, from = game(), ...outcome }: Fight): GameState => {
    const foe = encounter.foe ?? 'sale-rover'
    const battle = startBattle(foe, createRng(1))
    const done = finishLiveBattle(
      { ...from, encounter: { foe, ...encounter, battle } },
      {
        end: 'sunk',
        hull: from.ship.hull,
        sailors: from.crew.sailors,
        chargesUsed: 0,
        enemy: { hull: 0, cannons: 6, sailors: 20, rigging: 1 },
        seconds: 60,
        ...outcome,
      },
    )
    if (!done.ok) throw new Error(done.error)
    return done.state
  }

  const manned = (sailors: number): GameState => {
    const state = game()
    return { ...state, crew: { ...state.crew, sailors } }
  }

  it('counts a victory once, with all it shows', () => {
    const { deeds } = fight({ from: manned(9) })
    expect(deeds).toMatchObject({
      victories: 1,
      pirates: 1,
      boardings: 0,
      soundVictories: 1,
      daringVictories: 1,
      squadrons: 0,
      famousPirates: ['sale-rover'],
    })
    expect(fight({ from: manned(10) }).deeds?.daringVictories).toBe(0)
  })

  it('asks for nine tenths of the hull', () => {
    const full = SHIP_TYPES.hoy.hull
    expect(fight({ hull: full * 0.9 }).deeds?.soundVictories).toBe(1)
    expect(fight({ hull: full * 0.9 - 1 }).deeds?.soundVictories).toBe(0)
  })

  it('makes little of a merchant beaten without a scratch', () => {
    const won = (foe: NpcId) => fight({ encounter: { foe } }).deeds
    expect(won('anna')).toMatchObject({ victories: 1, soundVictories: 0 })
    expect(won('manila-squadron')?.soundVictories).toBe(1)
  })

  it('gives nothing for a battle lost or broken off', () => {
    for (const end of ['beaten', 'withdrew'] as const)
      expect(fight({ end }).deeds).toEqual(NO_DEEDS)
  })

  it('counts getting away from pirates, not from warships', () => {
    expect(fight({ end: 'escaped' }).deeds?.escapes).toBe(1)
    expect(fight({ end: 'escaped', encounter: { foe: 'manila-squadron' } }).deeds?.escapes).toBe(0)
    for (let seed = 1; seed < 200; seed++) {
      const run = fleeEncounter({ ...game(), rngState: seed, encounter: { foe: 'sale-rover' } })
      if (!run.ok) throw new Error(run.error)
      expect(run.state.deeds?.escapes ?? 0).toBe(run.escaped ? 1 : 0)
      if (run.escaped) return
    }
    throw new Error('never got away in 200 tries')
  })

  it('knows a squadron of three from a smaller company', () => {
    const escort = { name: 'пінас', type: 'pinnace', cannons: 8, crew: 40, speed: 100 } as const
    const squadron = (escorts: number, fates: EscortFate[]) =>
      fight({
        end: 'captured',
        encounter: {
          foe: 'manila-squadron',
          escorts: Array.from({ length: escorts }, () => escort),
        },
        escorts: fates,
        escortHulls: fates.map(() => 10),
      }).deeds
    expect(squadron(2, ['sunk', 'captured'])).toMatchObject({ squadrons: 1, boardings: 2, pirates: 0 })
    expect(squadron(2, ['sunk', 'afloat'])?.squadrons).toBe(0)
    expect(squadron(1, ['sunk'])?.squadrons).toBe(0)
  })

  it('wants all seven famous pirates, each of them once, and Kruk is not one', () => {
    const beatAll = [...FAMOUS, ...FAMOUS, 'widows-lot' as const].reduce<GameState>((from, foe) => {
      const { encounter: _read, ...next } = fight({ from, encounter: { foe } })
      return next
    }, game())
    expect(progressOf(beatAll, 'terrorOfTheSeas')).toBe(7)
    expect(beatAll.deeds?.famousPirates).toHaveLength(7)
    expect(beatAll.deeds?.pirates).toBe(15)
  })
})

describe('people, wonders and the island', () => {
  const friendOf = (count: number): GameState['reputation'] =>
    Object.fromEntries(STATE_IDS.slice(0, count).map((id) => [id, 30]))

  it('remembers old friends for seven countries, and wants twelve at once', () => {
    const six = noteAchievements(game({ reputation: friendOf(6) })).state
    const lost = noteAchievements({ ...six, reputation: { [STATE_IDS[6]]: 30 } }).state
    expect(earnedOn(lost, 'sevenCapitals')).toBe(lost.day)
    expect(progressOf(lost, 'welcomeEverywhere')).toBe(1)
    expect(noteAchievements(game({ reputation: friendOf(12) })).earned).toContain(
      'welcomeEverywhere',
    )
  })

  it('counts passengers and sold prizes when the ship comes in', () => {
    const start = game()
    const passage = { id: 'a', to: 'seville' as const, count: 8, fare: 100, dueDay: 99 }
    const player = { ...start.player, passengers: [passage] }
    const prizes = [{ name: 'пінас', type: 'pinnace' as const, hull: 20 }]
    const set = setCourse({ ...start, player, prizes }, { kind: 'port', portId: 'seville' })
    if (!set.ok) throw new Error(set.error)
    let state = set.state
    for (let day = 0; day < 60 && state.voyage; day++) state = sailDay(state).state
    expect(state.deeds).toMatchObject({ passengers: 8, prizes: 1 })
  })

  it('sees a captain with neither money nor goods put to sea again', () => {
    const start = game()
    const set = setCourse(
      { ...start, player: { ...start.player, gold: 5 } },
      { kind: 'port', portId: 'seville' },
    )
    if (!set.ok) throw new Error(set.error)
    let state = set.state
    for (let day = 0; day < 60 && state.voyage; day++) state = sailDay(state).state
    expect(state.deeds?.rescues).toBe(1)
    expect(progressOf(state, 'emptyPockets')).toBe(0)
    const out = setCourse(state, { kind: 'port', portId: 'lisbon' })
    if (!out.ok) throw new Error(out.error)
    expect(progressOf(out.state, 'emptyPockets')).toBe(1)
  })

  it('gives a hungry island a second chance', () => {
    const hungry = { ...createIsland(), landedOn: 1, winter: { endedOn: 91, hungryDays: 40 } }
    let state = game({ day: 100, island: { ...hungry, grain: FED_DAYS + 1 } })
    for (let day = 1; day < FED_DAYS; day++) state = passDay(state).state
    expect(progressOf(state, 'fullWinter')).toBe(0)
    expect(progressOf(passDay(state).state, 'fullWinter')).toBe(1)
    const starved = passDay({ ...state, island: { ...hungry, grain: 0 } }).state
    expect(starved.deeds?.fedDays).toBe(0)
    const good = { ...hungry, winter: { endedOn: 91, hungryDays: 10 } }
    expect(progressOf(game({ island: good }), 'fullWinter')).toBe(1)
  })

  it('welcomes home only after a thousand days, and only in the first port', () => {
    expect(progressOf(game({ day: 1000 }), 'homeBerth')).toBe(0)
    expect(progressOf(game({ day: 1001 }), 'homeBerth')).toBe(1)
    const away = game({ day: 1001, location: { kind: 'port', portId: 'seville' } })
    expect(progressOf(away, 'homeBerth')).toBe(0)
  })

  it('keeps the last page of the story closed', () => {
    expect(progressOf(game(), 'freePort')).toBe(0)
  })
})

describe('hidden achievements', () => {
  it('are not given away by the encyclopedia', () => {
    const book = JSON.stringify(PEOPLE_ARTICLES)
    for (const id of ACHIEVEMENT_IDS.filter(isHidden)) {
      expect(book).not.toContain(achievement(id).name)
      expect(book).not.toContain(achievement(id).how)
    }
  })
})

describe('the save', () => {
  it('keeps the deeds', () => {
    const storage = memory()
    const state = claimReward(earner(['firstProfit', 'tenGoods']), 'firstProfit')
    saveGame(storage, state)
    expect(loadGame(storage)?.deeds).toEqual(state.deeds)
  })

  it('mends a damaged record instead of losing the game', () => {
    const storage = memory()
    const broken = {
      ...NO_DEEDS,
      profit: 'plenty',
      miles: 40,
      goods: ['salt', 'gold bars'],
      earned: { firstProfit: 3, fromTheFuture: 5 },
      claimed: ['fromTheFuture'],
      victories: 4,
      escapes: -2,
      famousPirates: ['sale-rover', 'anna'],
      friends: ['spain', 'atlantis'],
    }
    saveGame(storage, { ...game(), deeds: broken as unknown as Deeds })
    expect(loadGame(storage)?.deeds).toEqual({
      ...NO_DEEDS,
      miles: 40,
      goods: ['salt'],
      earned: { firstProfit: 3 },
      victories: 4,
      famousPirates: ['sale-rover'],
      friends: ['spain'],
    })
  })
})
