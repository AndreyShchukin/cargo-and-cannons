import { describe, expect, it } from 'vitest'
import {
  BRANCH_IDS,
  MAX_LEVEL,
  ROW_POINTS,
  SKILL_IDS,
  SKILLS,
  type SkillId,
} from '../src/data/skills.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { sicknessChance } from '../src/engine/events.ts'
import {
  convoySpeedFactorOf,
  duesFactorOf,
  estatePerksOf,
  freePoints,
  gainXp,
  isMastered,
  learnSkill,
  levelOf,
  pointsIn,
  profitXp,
  rankOf,
  xpForLevel,
  type Career,
} from '../src/engine/career.ts'
import { createEstate, produceDay, warehouseCapacityIn } from '../src/engine/production.ts'
import { rentIn } from '../src/engine/realEstate.ts'
import { houseRent } from '../src/data/realEstate.ts'
import { boostGains } from '../src/engine/reputation.ts'
import { errandIn } from '../src/engine/errands.ts'
import { huntBonusOf, seaLuckOf } from '../src/engine/career.ts'
import {
  buyGoods,
  cannonPriceFor,
  createGame,
  tributeFor,
  hireSailorsHere,
  learnSkillHere,
  loanLimitOf,
  sellGoods,
  termsIn,
  type GameState,
} from '../src/state/game.ts'

const times = (count: number, skill: SkillId): SkillId[] => Array<SkillId>(count).fill(skill)

const withSkills = (game: GameState, ...skills: SkillId[]): GameState => ({
  ...game,
  career: { xp: xpForLevel(MAX_LEVEL), skills },
})

describe('career', () => {
  it('climbs levels with experience, up to the highest', () => {
    expect(levelOf({ xp: 0, skills: [] })).toBe(1)
    expect(levelOf({ xp: xpForLevel(2), skills: [] })).toBe(2)
    expect(levelOf({ xp: xpForLevel(3) - 1, skills: [] })).toBe(2)
    expect(levelOf({ xp: xpForLevel(3), skills: [] })).toBe(3)
    expect(levelOf({ xp: 1e9, skills: [] })).toBe(MAX_LEVEL)
    expect(MAX_LEVEL).toBe(60)
    // each level asks more than the one before
    for (let level = 2; level < MAX_LEVEL; level++)
      expect(xpForLevel(level + 1) - xpForLevel(level)).toBeGreaterThan(
        xpForLevel(level) - xpForLevel(level - 1),
      )
  })

  it('gives a point a level, and a rank of a skill for each point', () => {
    const career: Career = { xp: xpForLevel(3), skills: [] }
    expect(freePoints(career)).toBe(2)
    const first = learnSkill(career, 'haggler')
    if (!first.ok) throw new Error(first.error)
    const second = learnSkill(first.career, 'haggler')
    if (!second.ok) throw new Error(second.error)
    expect(rankOf(second.career, 'haggler')).toBe(2)
    expect(learnSkill(second.career, 'dealer')).toEqual({ ok: false, error: 'no-points' })
  })

  it('stops a skill at its last rank', () => {
    const career: Career = { xp: xpForLevel(MAX_LEVEL), skills: Array(5).fill('haggler') }
    expect(isMastered(career, 'haggler')).toBe(true)
    expect(learnSkill(career, 'haggler')).toEqual({ ok: false, error: 'already-learnt' })
  })

  it('opens a row once enough points are put into its branch', () => {
    const rich = (skills: SkillId[]): Career => ({ xp: xpForLevel(MAX_LEVEL), skills })
    const four = Array<SkillId>(4).fill('haggler')
    expect(learnSkill(rich(four), 'masterCraft')).toEqual({ ok: false, error: 'locked' })
    expect(learnSkill(rich([...four, 'haggler']), 'masterCraft').ok).toBe(true)
    // points in another branch do not count
    expect(learnSkill(rich([...four, 'selfTaught']), 'masterCraft')).toEqual({
      ok: false,
      error: 'locked',
    })
    // the row is open but the skill it grows from is not begun
    expect(learnSkill(rich(Array(5).fill('dealer')), 'masterCraft')).toEqual({
      ok: false,
      error: 'locked',
    })
    expect(pointsIn(rich([...four, 'selfTaught']), 'merchant')).toBe(4)
  })

  it('has 47 skills and 165 ranks over three branches, with 61 points to spend', () => {
    expect(SKILL_IDS).toHaveLength(47)
    expect(SKILL_IDS.reduce((sum, skill) => sum + SKILLS[skill].ranks, 0)).toBe(165)
    expect(freePoints({ xp: xpForLevel(MAX_LEVEL), skills: [] })).toBe(61)
    for (const branch of BRANCH_IDS) {
      const skills = SKILL_IDS.filter((skill) => SKILLS[skill].branch === branch)
      expect(skills.length).toBeGreaterThanOrEqual(15)
      const places = new Set(
        skills.map((skill) => `${SKILLS[skill].place.column}:${SKILLS[skill].place.row}`),
      )
      expect(places.size).toBe(skills.length)
    }
    for (const skill of SKILL_IDS)
      for (const needed of SKILLS[skill].requires) {
        expect(SKILLS[needed].branch).toBe(SKILLS[skill].branch)
        expect(SKILLS[needed].place.row).toBeLessThan(SKILLS[skill].place.row)
      }
    expect(ROW_POINTS).toEqual([0, 5, 10, 15, 20, 25])
  })

  it('counts trading profit, never a loss', () => {
    expect(profitXp(100)).toBe(10)
    expect(profitXp(-500)).toBe(0)
    expect(gainXp({ xp: 5, skills: [] }, 0)).toEqual({ xp: 5, skills: [] })
  })

  it('earns experience for selling at a profit', () => {
    const game = createGame(3)
    const bought = buyGoods(game, 'wine', 20)
    if (!bought.ok) throw new Error(bought.error)
    const rich = {
      ...bought.state,
      player: {
        ...bought.state.player,
        cargo: {
          ...bought.state.player.cargo,
          wine: { quantity: 20, averageCost: 1 },
        },
      },
    }
    const sold = sellGoods(rich, 'wine', 20)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.state.career.xp).toBe(profitXp(sold.profit))
  })
})

describe('skills', () => {
  it('make buying cheaper and selling dearer, a little a rank', () => {
    const game = createGame(3)
    const one = withSkills(game, 'haggler', 'dealer')
    const skilled = withSkills(game, ...times(5, 'haggler'), ...times(5, 'dealer'))
    const lisbon = (state: GameState) => termsIn(state, 'lisbon')
    expect(lisbon(one).buyDiscount).toBeGreaterThan(lisbon(game).buyDiscount)
    expect(lisbon(skilled).buyDiscount).toBeGreaterThan(lisbon(one).buyDiscount)
    expect(lisbon(one).spread).toBeLessThan(lisbon(game).spread)
    expect(lisbon(skilled).spread).toBeLessThan(lisbon(one).spread)
  })

  it('lets trusted captains borrow more', () => {
    const game = createGame(3)
    expect(loanLimitOf(withSkills(game, 'creditworthy'))).toBeGreaterThan(loanLimitOf(game))
    expect(loanLimitOf(withSkills(game, ...times(3, 'creditworthy')))).toBeGreaterThan(
      loanLimitOf(withSkills(game, 'creditworthy')),
    )
  })

  it('makes sailors cheaper for a recruiter', () => {
    const game = { ...createGame(3), crew: { sailors: 0 } }
    const plain = hireSailorsHere(game, 2)
    const recruited = hireSailorsHere(withSkills(game, ...times(5, 'recruiter')), 2)
    if (!plain.ok || !recruited.ok) throw new Error('hire failed')
    expect(recruited.state.player.gold - plain.state.player.gold).toBe(4)
  })

  it('never keeps a fraction of a ducat', () => {
    const game = { ...createGame(3), crew: { sailors: 0 } }
    const recruited = hireSailorsHere(withSkills(game, 'recruiter'), 1)
    if (!recruited.ok) throw new Error('hire failed')
    expect(Number.isInteger(recruited.state.player.gold)).toBe(true)
  })

  it('speeds the ship once learnt', () => {
    const game = {
      ...withSkills(createGame(3)),
      player: { ...createGame(3).player, gold: 9999 },
    }
    const learnt = learnSkillHere(game, 'selfTaught')
    if (!learnt.ok) throw new Error(learnt.error)
    expect(learnt.state.career.skills).toEqual(['selfTaught'])
    expect(learnt.state.shipSpeed).toBeGreaterThanOrEqual(game.shipSpeed)
    const twice = learnSkillHere(learnt.state, 'selfTaught')
    if (!twice.ok) throw new Error(twice.error)
    const all = [2, 3, 4].reduce((state) => {
      const next = learnSkillHere(state, 'selfTaught')
      if (!next.ok) throw new Error(next.error)
      return next.state
    }, twice.state)
    expect(all.shipSpeed).toBeGreaterThan(game.shipSpeed)
    const fast = hireSailorsHere(all, 1)
    const slow = hireSailorsHere(game, 1)
    if (!fast.ok || !slow.ok) throw new Error('hire failed')
    expect(fast.state.shipSpeed).toBeGreaterThan(slow.state.shipSpeed)
  })

  it('cuts port dues for a friend of the customs men', () => {
    expect(duesFactorOf({ xp: 0, skills: times(5, 'customsFriend') })).toBeCloseTo(0.6)
  })

  it('keeps scurvy away longer for an ocean navigator', () => {
    const luck = seaLuckOf({ xp: 0, skills: times(3, 'oceanNavigator') })
    expect(luck.scurvyDelay).toBe(30)
    expect(sicknessChance(90, luck.scurvyDelay)).toBe(sicknessChance(60))
    expect(sicknessChance(90, luck.scurvyDelay)).toBeLessThan(sicknessChance(90))
  })

  it('never lets a wholesaler make money buying and selling in one port', () => {
    const game = withSkills(
      { ...createGame(3), player: { ...createGame(3).player, gold: 50_000 } },
      ...times(5, 'wholesaler'),
    )
    const bought = buyGoods(game, 'wine', 60)
    if (!bought.ok) throw new Error(bought.error)
    const sold = sellGoods(bought.state, 'wine', 60)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.state.player.gold).toBeLessThan(game.player.gold)
  })

  it('moves the market less for a wholesaler', () => {
    const rich = { ...createGame(3), player: { ...createGame(3).player, gold: 50_000 } }
    const plain = buyGoods(rich, 'wine', 60)
    const bulk = buyGoods(withSkills(rich, ...times(5, 'wholesaler')), 'wine', 60)
    if (!plain.ok || !bulk.ok) throw new Error('buy failed')
    expect(bulk.state.player.gold).toBeGreaterThan(plain.state.player.gold)
  })

  it('lets a fleet admiral share half his speed and thrift with his convoys', () => {
    const career: Career = {
      xp: 0,
      skills: [...times(5, 'selfTaught'), ...times(5, 'thrifty'), 'fleetAdmiral'],
    }
    expect(convoySpeedFactorOf(career)).toBeCloseTo(1.025)
    expect(estatePerksOf(career)).toMatchObject({ convoySpeed: 1.025, convoyUpkeep: 0.8 })
    expect(estatePerksOf({ xp: 0, skills: ['tradingHouse'] }).takings).toBeCloseTo(1.1)
    expect(estatePerksOf({ xp: 0, skills: [] })).toEqual({ storeFactor: 1, rentFactor: 1 })
  })

  it('gets more out of a master craftsman’s workshop', () => {
    const estate = {
      workshops: ['distillery' as const],
      warehouses: {
        gdansk: {
          ...createGame(1).player.cargo,
          grain: { quantity: 100, averageCost: 10 },
        },
      },
    }
    const plain = produceDay(estate).made.distillery ?? 0
    const master = produceDay(estate, 0.2).made.distillery ?? 0
    expect(master).toBe(plain + Math.floor(plain * 0.2))
  })
})

describe('new skills', () => {
  const ready = (game: GameState, ...skills: SkillId[]): GameState => ({
    ...game,
    career: { xp: xpForLevel(MAX_LEVEL), skills },
  })
  const learn = (game: GameState, skill: SkillId): GameState => {
    const learnt = learnSkillHere(game, skill)
    if (!learnt.ok) throw new Error(learnt.error)
    return learnt.state
  }

  it('widen the hold rank by rank', () => {
    const game = ready(createGame(3), ...times(5, 'selfTaught'), ...times(5, 'recruiter'))
    const roomy = learn(learn(game, 'roomyHold'), 'roomyHold')
    const hold = SHIP_TYPES[game.ship.type].hold
    expect(roomy.player.holdCapacity).toBe(Math.round(hold * 1.04))
  })

  it('give the estate its warehouse, rent and steward terms', () => {
    const base = ready(
      createGame(3),
      ...times(5, 'haggler'),
      ...times(5, 'dealer'),
      ...times(5, 'customsFriend'),
    )
    const keeper = learn(base, 'storekeeper')
    expect(keeper.estate.perks?.storeFactor).toBeCloseTo(1.1)
    const landlord = learn(learn(keeper, 'landlord'), 'goodMaster')
    expect(landlord.estate.perks).toEqual({
      storeFactor: 1.1,
      rentFactor: 1.05,
      commission: 0.22,
    })
    const estate = {
      ...createEstate(),
      warehouses: { lisbon: createGame(1).player.cargo },
    }
    const perks = landlord.estate.perks ?? { storeFactor: 1, rentFactor: 1 }
    expect(warehouseCapacityIn({ ...estate, perks }, 'lisbon')).toBe(
      Math.round(warehouseCapacityIn(estate, 'lisbon') * 1.1),
    )
    expect(rentIn({ ...estate, perks }, 'lisbon')).toBe(Math.round(houseRent('lisbon') * 1.05))
  })

  it('make cannons cheaper, tribute smaller and the hunt richer', () => {
    const game = createGame(3)
    const warrior = ready(
      game,
      ...times(5, 'gunner'),
      ...times(3, 'founder'),
      ...times(3, 'parley'),
      ...times(5, 'bountyHunter'),
    )
    expect(cannonPriceFor(warrior)).toBe(Math.round(cannonPriceFor(game) * 0.76))
    expect(tributeFor(warrior)).toBeLessThan(tributeFor(game))
    const hunts = Array.from({ length: 60 }, (_, day) =>
      ['lisbon', 'genoa'].map((port) =>
        errandIn(port as 'lisbon', day, false, huntBonusOf(warrior.career)),
      ),
    )
      .flat()
      .filter((errand) => errand?.kind === 'hunt')
    expect(hunts.length).toBeGreaterThan(0)
    for (const hunt of hunts) expect(hunt?.reward).toBeGreaterThanOrEqual(750)
  })

  it('make the kind sea events more likely', () => {
    expect(
      seaLuckOf(ready(createGame(3), ...times(3, 'windCatcher'), ...times(3, 'pilot')).career),
    ).toEqual({
      wreck: 2,
      fairWind: 2,
      scurvyDelay: 0,
    })
  })

  it('grow standing gains but not losses', () => {
    expect(boostGains({ spain: 10, france: 5 }, { spain: 20, france: 0 }, 1.5)).toEqual({
      spain: 25,
      france: 0,
    })
  })
})

describe('saves from before ranked skills', () => {
  it('get every point back, and lose what the old skills gave', async () => {
    const { loadGame, SAVE_KEY } = await import('../src/state/save.ts')
    const game = createGame(4)
    const old = {
      ...game,
      version: 32,
      career: { ...game.career, xp: xpForLevel(5), skills: ['haggler', 'roomyHold'] },
      player: { ...game.player, holdCapacity: game.player.holdCapacity + 10 },
      estate: { ...game.estate, perks: { storeFactor: 1.5, rentFactor: 1.25 } },
    }
    const store = new Map<string, string>([[SAVE_KEY, JSON.stringify(old)]])
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    }
    const loaded = loadGame(storage)
    expect(loaded?.career).toMatchObject({ xp: xpForLevel(5), skills: [] })
    expect(freePoints(loaded!.career)).toBe(4)
    expect(loaded?.player.holdCapacity).toBe(SHIP_TYPES[game.ship.type].hold)
    expect(loaded?.estate.perks).toBeUndefined()
    expect(loaded?.shipSpeed).toBe(game.shipSpeed)
  })
})

describe('saves from before the career', () => {
  it('start with no experience', async () => {
    const { loadGame, SAVE_KEY } = await import('../src/state/save.ts')
    const { career: _none, ...game } = createGame(4)
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    }
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, version: 17 }))
    expect(loadGame(storage)?.career).toMatchObject({ xp: 0, skills: [] })
  })
})
