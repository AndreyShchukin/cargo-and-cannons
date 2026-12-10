import { describe, expect, it } from 'vitest'
import { MAX_LEVEL, type SkillId } from '../src/data/skills.ts'
import {
  freePoints,
  gainXp,
  learnSkill,
  levelOf,
  profitXp,
  xpForLevel,
  type Career,
} from '../src/engine/career.ts'
import { produceDay } from '../src/engine/production.ts'
import {
  buyGoods,
  createGame,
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
    expect(levelOf({ xp: 100, skills: [] })).toBe(2)
    expect(levelOf({ xp: 299, skills: [] })).toBe(2)
    expect(levelOf({ xp: 300, skills: [] })).toBe(3)
    expect(levelOf({ xp: 1e9, skills: [] })).toBe(MAX_LEVEL)
  })

  it('gives a point a level and learns each branch in order', () => {
    const career: Career = { xp: xpForLevel(3), skills: [] }
    expect(freePoints(career)).toBe(2)
    expect(learnSkill(career, 'dealer')).toEqual({ ok: false, error: 'locked' })
    const first = learnSkill(career, 'haggler')
    if (!first.ok) throw new Error(first.error)
    expect(learnSkill(first.career, 'haggler')).toEqual({ ok: false, error: 'already-learnt' })
    const second = learnSkill(first.career, 'marketWise')
    if (!second.ok) throw new Error(second.error)
    expect(learnSkill(second.career, 'selfTaught')).toEqual({ ok: false, error: 'no-points' })
  })

  it('counts trading profit, never a loss', () => {
    expect(profitXp(100)).toBe(20)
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
        cargo: { ...bought.state.player.cargo, wine: { quantity: 20, averageCost: 1 } },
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
      loanLimitOf(withSkills(game, 'haggler', 'marketWise', 'dealer', 'creditworthy')),
    ).toBeGreaterThan(loanLimitOf(game))
  })

  it('makes sailors cheaper for a recruiter', () => {
    const game = { ...createGame(3), crew: { sailors: 0 } }
    const plain = hireSailorsHere(game, 2)
    const recruited = hireSailorsHere(
      withSkills(game, 'selfTaught', 'oldSalt', 'cleanHold', 'recruiter'),
      2,
    )
    if (!plain.ok || !recruited.ok) throw new Error('hire failed')
    expect(recruited.state.player.gold - plain.state.player.gold).toBe(4)
  })

  it('speeds the ship once learnt', () => {
    const game = { ...withSkills(createGame(3)), player: { ...createGame(3).player, gold: 9999 } }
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
        gdansk: { ...createGame(1).player.cargo, grain: { quantity: 100, averageCost: 10 } },
      },
    }
    const plain = produceDay(estate).made.distillery ?? 0
    const master = produceDay(estate, 0.2).made.distillery ?? 0
    expect(master).toBe(plain + Math.floor(plain * 0.2))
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
