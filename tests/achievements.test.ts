import { describe, expect, it } from 'vitest'
import {
  ACHIEVEMENT_IDS,
  ACHIEVEMENTS,
  achievement,
  type AchievementId,
} from '../src/data/achievements.ts'
import { GOOD_IDS } from '../src/data/goods.ts'
import { OPEN_PORT_IDS, PORTS } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { MAX_WORKSHOP_LEVEL } from '../src/data/workshops.ts'
import { freePoints } from '../src/engine/career.ts'
import { loansSettled, NO_DEEDS, type Deeds } from '../src/engine/deeds.ts'
import { createBank, type LoanContract } from '../src/engine/bank.ts'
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
  sailDay,
  sellGoods,
  setCourse,
  type GameState,
} from '../src/state/game.ts'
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
  })

  it('says the number it asks for in the words of the task', () => {
    for (const id of ['allEurope', 'newWorld', 'spiceRoute', 'farEast', 'everyHarbour', 'everyGood'] as const)
      expect(ACHIEVEMENTS[id].how).toContain(String(ACHIEVEMENTS[id].goal))
  })

  it('has different names, and nine in each chapter', () => {
    expect(new Set(ACHIEVEMENT_IDS.map((id) => achievement(id).name)).size).toBe(36)
    for (const chapter of ['trade', 'ports', 'ships', 'estate'])
      expect(ACHIEVEMENT_IDS.filter((id) => achievement(id).chapter === chapter)).toHaveLength(9)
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
      principal: 500,
      rate: 0.1,
      signed: 10,
      ends: 100,
      owed: 500,
    }
    const before = { ...createBank(), contracts: [loan] }
    const after = createBank()
    expect(loansSettled(before, after, 50)).toBe(1)
    expect(loansSettled(before, before, 50)).toBe(0)
    expect(loansSettled(before, after, 12)).toBe(0)
    expect(loansSettled(before, after, 101)).toBe(0)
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
    const rich = noteAchievements(game({ player: { ...player, gold: 500_000 } })).state
    expect(earnedOn(rich, 'halfMillion')).toBeDefined()
    const spent = noteAchievements({ ...rich, player: { ...player, gold: 0 } }).state
    expect(earnedOn(spent, 'halfMillion')).toBeDefined()

    const loan: LoanContract = { kind: 'loan', id: 1, port: 'genoa', principal: 1000, rate: 0.1, signed: 1, ends: 90, owed: 1000 }
    const borrower = game({
      player: { ...player, gold: 500_000 },
      bank: { ...createBank(), contracts: [loan] },
    })
    expect(progressOf(borrower, 'halfMillion')).toBe(499_000)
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
    expect(paid.career.xp).toBe(state.career.xp + 200)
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
    }
    saveGame(storage, { ...game(), deeds: broken as unknown as Deeds })
    expect(loadGame(storage)?.deeds).toEqual({
      ...NO_DEEDS,
      miles: 40,
      goods: ['salt'],
      earned: { firstProfit: 3 },
    })
  })
})
