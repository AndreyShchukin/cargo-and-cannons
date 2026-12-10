import { describe, expect, it } from 'vitest'
import { BRANCH_IDS, MAX_LEVEL, SKILL_IDS, SKILLS, type SkillId } from '../src/data/skills.ts'
import {
  freePoints,
  gainXp,
  learnSkill,
  levelOf,
  profitXp,
  xpForLevel,
  type Career,
} from '../src/engine/career.ts'
import { createEstate, produceDay, warehouseCapacityIn } from '../src/engine/production.ts'
import { rentIn } from '../src/engine/realEstate.ts'
import { houseRent } from '../src/data/realEstate.ts'
import { boostGains } from '../src/engine/reputation.ts'
import { errandIn } from '../src/engine/errands.ts'
import { huntBonusOf, ROOMY_HOLD_FACTOR, seaLuckOf } from '../src/engine/career.ts'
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

const withSkills = (game: GameState, ...skills: SkillId[]): GameState => ({
  ...game,
  career: { xp: xpForLevel(MAX_LEVEL), skills },
})

describe('career', () => {
  it('climbs levels with experience, up to the highest', () => {
    expect(levelOf({ xp: 0, skills: [] })).toBe(1)
    expect(levelOf({ xp: 30, skills: [] })).toBe(2)
    expect(levelOf({ xp: 149, skills: [] })).toBe(2)
    expect(levelOf({ xp: 150, skills: [] })).toBe(3)
    expect(levelOf({ xp: 1e9, skills: [] })).toBe(MAX_LEVEL)
    expect(MAX_LEVEL).toBe(25)
    // each level asks more than the one before
    for (let level = 2; level < MAX_LEVEL; level++)
      expect(xpForLevel(level + 1) - xpForLevel(level)).toBeGreaterThan(
        xpForLevel(level) - xpForLevel(level - 1),
      )
  })

  it('gives a point a level and opens a skill once what it grows from is learnt', () => {
    const career: Career = { xp: xpForLevel(3), skills: [] }
    expect(freePoints(career)).toBe(2)
    expect(learnSkill(career, 'dealer')).toEqual({
      ok: false,
      error: 'locked',
    })
    const first = learnSkill(career, 'haggler')
    if (!first.ok) throw new Error(first.error)
    expect(learnSkill(first.career, 'haggler')).toEqual({
      ok: false,
      error: 'already-learnt',
    })
    // both lines open after the first skill
    expect(learnSkill(first.career, 'dealer').ok).toBe(true)
    const second = learnSkill(first.career, 'masterCraft')
    if (!second.ok) throw new Error(second.error)
    expect(learnSkill(second.career, 'selfTaught')).toEqual({
      ok: false,
      error: 'no-points',
    })
  })

  it('crowns a branch only when both its lines are learnt', () => {
    const rich = (skills: SkillId[]): Career => ({
      xp: xpForLevel(MAX_LEVEL),
      skills,
    })
    const oneLine: SkillId[] = ['haggler', 'dealer', 'marketWise', 'wellConnected', 'creditworthy']
    expect(learnSkill(rich(oneLine), 'usurer')).toEqual({
      ok: false,
      error: 'locked',
    })
    const both = [...oneLine, 'masterCraft', 'storekeeper', 'landlord', 'goodMaster'] as SkillId[]
    expect(learnSkill(rich(both), 'usurer').ok).toBe(true)
  })

  it('has ten skills in every branch, more than the points a captain earns', () => {
    for (const branch of BRANCH_IDS)
      expect(SKILL_IDS.filter((skill) => SKILLS[skill].branch === branch)).toHaveLength(10)
    expect(SKILL_IDS.length).toBeGreaterThan(MAX_LEVEL - 1)
    for (const skill of SKILL_IDS)
      for (const needed of SKILLS[skill].requires)
        expect(SKILLS[needed].branch).toBe(SKILLS[skill].branch)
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
  it('make buying cheaper and selling dearer', () => {
    const game = createGame(3)
    const skilled = withSkills(game, 'haggler', 'marketWise', 'dealer')
    expect(termsIn(skilled, 'lisbon').buyDiscount).toBeCloseTo(
      termsIn(game, 'lisbon').buyDiscount + 0.02,
    )
    expect(termsIn(skilled, 'lisbon').spread).toBeCloseTo(termsIn(game, 'lisbon').spread - 0.02)
  })

  it('lets trusted captains borrow more', () => {
    const game = createGame(3)
    expect(
      loanLimitOf(
        withSkills(game, 'haggler', 'dealer', 'marketWise', 'wellConnected', 'creditworthy'),
      ),
    ).toBeGreaterThan(loanLimitOf(game))
  })

  it('makes sailors cheaper for a recruiter', () => {
    const game = { ...createGame(3), crew: { sailors: 0 } }
    const plain = hireSailorsHere(game, 2)
    const recruited = hireSailorsHere(withSkills(game, 'selfTaught', 'recruiter'), 2)
    if (!plain.ok || !recruited.ok) throw new Error('hire failed')
    expect(recruited.state.player.gold - plain.state.player.gold).toBe(4)
  })

  it('speeds the ship once learnt', () => {
    const game = {
      ...withSkills(createGame(3)),
      player: { ...createGame(3).player, gold: 9999 },
    }
    const learnt = learnSkillHere(game, 'selfTaught')
    if (!learnt.ok) throw new Error(learnt.error)
    expect(learnt.state.career.skills).toEqual(['selfTaught'])
    expect(learnt.state.shipSpeed).toBeGreaterThan(game.shipSpeed)
    const fast = hireSailorsHere(learnt.state, 1)
    const slow = hireSailorsHere(game, 1)
    if (!fast.ok || !slow.ok) throw new Error('hire failed')
    expect(fast.state.shipSpeed).toBeGreaterThan(slow.state.shipSpeed)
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

  it('widen the hold once learnt, and keep it on a new ship', () => {
    const game = ready(createGame(3), 'selfTaught', 'recruiter', 'cleanHold')
    const roomy = learn(game, 'roomyHold')
    expect(roomy.player.holdCapacity).toBe(Math.round(game.player.holdCapacity * ROOMY_HOLD_FACTOR))
  })

  it('give the estate its warehouse, rent and steward terms', () => {
    const base = ready(createGame(3), 'haggler', 'masterCraft')
    const keeper = learn(base, 'storekeeper')
    expect(keeper.estate.perks?.storeFactor).toBe(1.5)
    const landlord = learn(learn(keeper, 'landlord'), 'goodMaster')
    expect(landlord.estate.perks).toEqual({
      storeFactor: 1.5,
      rentFactor: 1.25,
      commission: 0.15,
    })
    const estate = {
      ...createEstate(),
      warehouses: { lisbon: createGame(1).player.cargo },
    }
    expect(
      warehouseCapacityIn(
        { ...estate, perks: landlord.estate.perks ?? { storeFactor: 1, rentFactor: 1 } },
        'lisbon',
      ),
    ).toBe(Math.round(warehouseCapacityIn(estate, 'lisbon') * 1.5))
    expect(
      rentIn(
        { ...estate, perks: landlord.estate.perks ?? { storeFactor: 1, rentFactor: 1 } },
        'lisbon',
      ),
    ).toBe(Math.round(houseRent('lisbon') * 1.25))
  })

  it('make cannons cheaper, tribute smaller and the hunt richer', () => {
    const game = createGame(3)
    const warrior = ready(
      game,
      'gunner',
      'founder',
      'slippery',
      'parley',
      'pardoned',
      'bountyHunter',
    )
    expect(cannonPriceFor(warrior)).toBe(Math.round(cannonPriceFor(game) * 0.75))
    expect(tributeFor(warrior)).toBe(Math.round(tributeFor(game) * 0.5))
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
      seaLuckOf(ready(createGame(3), 'selfTaught', 'sharpLookout', 'windCatcher', 'pilot').career),
    ).toEqual({
      wreck: 2,
      fairWind: 2,
    })
  })

  it('grow standing gains but not losses', () => {
    expect(boostGains({ spain: 10, france: 5 }, { spain: 20, france: 0 }, 1.5)).toEqual({
      spain: 25,
      france: 0,
    })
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
    expect(loadGame(storage)?.career).toEqual({ xp: 0, skills: [] })
  })
})
