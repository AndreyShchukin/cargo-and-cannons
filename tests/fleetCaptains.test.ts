import { describe, expect, it } from 'vitest'
import { FLEET_CAPTAIN_MAX_LEVEL, FLEET_CAPTAIN_XP } from '../src/data/convoys.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { freePoints, rankOf, xpForLevel } from '../src/engine/career.ts'
import {
  convoyCaptainInTavern,
  convoyDailyCost,
  convoySpeed,
  escapeChance,
  fightChance,
  runConvoys,
  type Convoy,
} from '../src/engine/convoys.ts'
import {
  captainAt,
  captainFromTier,
  captainPace,
  captainSkim,
  captainTrade,
  captainWage,
  fleetCaptainLevel,
  seasoned,
  tavernCeiling,
} from '../src/engine/fleetCaptains.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { createGame } from '../src/state/game.ts'
import { loadGame, SAVE_KEY } from '../src/state/save.ts'
import { fleetCaptainSkills, fleetCaptainTitle } from '../src/ui/fleetCaptainText.ts'

const convoyWith = (captain: Convoy['captain'], overrides: Partial<Convoy> = {}): Convoy => ({
  id: 'c1',
  name: 'Чайка',
  ship: { type: 'flyboat', hull: SHIP_TYPES.flyboat.hull, cannons: 4 },
  ...(captain && { captain }),
  sailors: SHIP_TYPES.flyboat.crew.min,
  cargo: {},
  at: PORT_POSITIONS.gdansk,
  port: 'gdansk',
  restDays: 0,
  next: 0,
  unpaid: 0,
  log: [],
  earned: 0,
  since: 1,
  ...overrides,
})

describe('captains in the taverns', () => {
  it('a novice master finds only young captains; a famous one, seasoned men', () => {
    const levels = (playerLevel: number) =>
      Array.from({ length: 200 }, (_, day) =>
        fleetCaptainLevel(convoyCaptainInTavern('lisbon', day + 1, undefined, playerLevel)),
      )
    const young = levels(1)
    const famous = levels(30)
    expect(Math.max(...young)).toBeLessThanOrEqual(tavernCeiling(1))
    expect(tavernCeiling(1)).toBe(6)
    expect(Math.max(...famous)).toBeGreaterThan(tavernCeiling(1))
    expect(Math.max(...famous)).toBeLessThanOrEqual(tavernCeiling(30))
    expect(tavernCeiling(60)).toBe(40)
  })

  it('the same tavern seats the same man on the same day', () => {
    expect(convoyCaptainInTavern('gdansk', 9, undefined, 12)).toEqual(
      convoyCaptainInTavern('gdansk', 9, undefined, 12),
    )
  })
})

describe('a hired captain', () => {
  it('spends every point by his bent', () => {
    const sailor = captainAt('X', 12, 'sailor')
    expect(freePoints(sailor)).toBe(0)
    expect(rankOf(sailor, 'selfTaught')).toBe(5)
    const warrior = captainAt('X', 12, 'warrior')
    expect(rankOf(warrior, 'gunner')).toBe(5)
    const merchant = captainAt('X', 12, 'merchant')
    expect(rankOf(merchant, 'haggler')).toBe(5)
  })

  it('asks more, sails harder and steals less as he rises', () => {
    const novice = captainAt('X', 1, 'merchant')
    const master = captainAt('X', 25, 'merchant')
    expect(captainWage(master)).toBeGreaterThan(captainWage(novice))
    expect(captainPace(master)).toBeGreaterThan(captainPace(novice))
    expect(captainSkim(novice)).toBeCloseTo(0.06)
    expect(captainSkim(master)).toBe(0)
  })

  it('a merchant buys cheaper and sells dearer', () => {
    const trade = captainTrade(captainAt('X', 12, 'merchant'))
    expect(trade.buy).toBeLessThan(1)
    expect(trade.sell).toBeGreaterThan(1)
  })

  it('a sailor makes her faster and cheaper to keep', () => {
    const hulk = { type: 'hulk' as const, hull: SHIP_TYPES.hulk.hull, cannons: 0 }
    const merchant = convoyWith(captainAt('X', 30, 'merchant'), { ship: hulk })
    const sailor = convoyWith(captainAt('X', 30, 'sailor'), { ship: hulk })
    expect(convoyDailyCost(sailor)).toBeLessThan(convoyDailyCost(merchant))
    const oldMerchant = convoyWith(captainAt('X', 40, 'merchant'))
    const oldSailor = convoyWith(captainAt('X', 40, 'sailor'))
    expect(convoySpeed(oldSailor)).toBeGreaterThan(convoySpeed(oldMerchant))
  })

  it('a warrior beats off pirates more often, and a slippery one gets away more', () => {
    const merchant = convoyWith(captainAt('X', 15, 'merchant'))
    const warrior = convoyWith(captainAt('X', 15, 'warrior'))
    expect(fightChance(warrior, 'dunkirker')).toBeGreaterThan(fightChance(merchant, 'dunkirker'))
    const unskilled = convoyWith({ ...captainAt('X', 15, 'warrior'), skills: [] })
    expect(escapeChance(warrior, 'dunkirker')).toBeGreaterThan(escapeChance(unskilled, 'dunkirker'))
  })

  it('learns by experience, a point at each level, up to level 50', () => {
    const captain = captainAt('X', 3, 'sailor')
    const next = seasoned(captain, xpForLevel(4) - captain.xp)
    expect(fleetCaptainLevel(next)).toBe(4)
    expect(next.skills.length).toBe(captain.skills.length + 1)
    const top = seasoned(captainAt('X', 49, 'sailor'), 1e9)
    expect(fleetCaptainLevel(top)).toBe(FLEET_CAPTAIN_MAX_LEVEL)
  })

  it('gathers experience at sea, and the log and the day note his promotion', () => {
    const captain = captainAt('X', 2, 'sailor')
    const almost = { ...captain, xp: xpForLevel(3) - 1 }
    const game = createGame(3)
    const path = findSeaPath(PORT_POSITIONS.gdansk, PORT_POSITIONS.amsterdam)
    if (!path) throw new Error('no path')
    const course = { path, sailed: 0 }
    const atSea = convoyWith(almost, {
      order: { kind: 'recall', port: 'amsterdam' },
    })
    const { port: _p, ...sailing } = atSea
    const day = runConvoys(
      [{ ...sailing, course } as Convoy],
      game.market,
      { ...game.player, gold: 10_000 },
      game.estate,
      5,
    )
    const after = day.convoys[0]?.captain
    expect(after?.xp).toBeGreaterThanOrEqual(almost.xp + FLEET_CAPTAIN_XP.seaDay)
    expect(day.promoted).toEqual([{ id: 'c1', ship: 'Чайка', captain: 'X', level: 3 }])
    expect(day.convoys[0]?.log.at(-1)).toMatchObject({ note: 'promoted', level: 3 })
  })

  it('reads plainly in the tavern and on the fleet card', () => {
    const captain = captainAt('Нуну Велью', 12, 'sailor')
    expect(fleetCaptainTitle(captain)).toBe('рівень 12 · мореплавець')
    expect(fleetCaptainSkills(captain)).toMatch(/^Найкраще вміє: Штурман-самоук 5\/5/)
    expect(fleetCaptainSkills(captainAt('X', 1, 'sailor'))).toBe('Ще нічого не вміє: новачок.')
  })
})

describe('saves from before levelled captains', () => {
  it('turn a mate, a skipper and a master into levels 4, 9 and 15', () => {
    expect(fleetCaptainLevel(captainFromTier('X', 1))).toBe(4)
    expect(fleetCaptainLevel(captainFromTier('X', 3))).toBe(15)
    const game = createGame(3)
    const ship = convoyWith(undefined)
    const old = {
      ...game,
      version: 33,
      convoys: [{ ...ship, captain: { name: 'Нуну Велью', skill: 2 } }],
    }
    const store = new Map<string, string>([[SAVE_KEY, JSON.stringify(old)]])
    const loaded = loadGame({
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    })
    const captain = loaded?.convoys?.[0]?.captain
    expect(captain?.name).toBe('Нуну Велью')
    expect(captain && fleetCaptainLevel(captain)).toBe(9)
    expect(captain?.bent).toBe('sailor')
  })
})
