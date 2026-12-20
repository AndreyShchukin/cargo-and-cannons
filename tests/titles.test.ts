import { describe, expect, it } from 'vitest'
import { MAX_LEVEL, NEW_PORT_XP } from '../src/data/skills.ts'
import { SHIP_LEVEL } from '../src/data/titles.ts'
import { callAt, earnedPoints, freePoints, xpForLevel } from '../src/engine/career.ts'
import { createYards } from '../src/engine/shipyard.ts'
import { commandBar, nextTitle, titleFor, titleOf } from '../src/engine/titles.ts'
import { createRng } from '../src/engine/rng.ts'
import {
  buyConvoyShipHere,
  buyShipHere,
  createGame,
  orderShipHere,
  type GameState,
} from '../src/state/game.ts'

const atLevel = (game: GameState, level: number): GameState => ({
  ...game,
  career: { ...game.career, xp: xpForLevel(level) },
  player: { ...game.player, gold: 1_000_000 },
})

describe('titles', () => {
  it('come every ten levels', () => {
    expect(titleOf(1).name).toBe('Шкіпер')
    expect(titleOf(9).name).toBe('Шкіпер')
    expect(titleOf(10).name).toBe('Капітан')
    expect(titleOf(30).name).toBe('Капітан-генерал')
    expect(titleOf(MAX_LEVEL).name).toBe('Легенда морів')
    expect(nextTitle(15)?.level).toBe(20)
    expect(nextTitle(MAX_LEVEL)).toBeUndefined()
  })

  it('bring 61 skill points by level 60: one a level and one each at 50 and 60', () => {
    expect(earnedPoints(49)).toBe(48)
    expect(earnedPoints(50)).toBe(50)
    expect(earnedPoints(MAX_LEVEL)).toBe(61)
    expect(freePoints({ xp: xpForLevel(MAX_LEVEL), skills: [] })).toBe(61)
  })

  it('gate the ships: small craft for all, the galleon for a captain-general', () => {
    expect(titleFor('hoy').name).toBe('Шкіпер')
    expect(titleFor('fluyt').level).toBe(10)
    expect(titleFor('galleon').level).toBe(30)
    expect(SHIP_LEVEL.carrack).toBe(40)
    expect(commandBar(9, {}, 'amsterdam', 'fluyt')).toBe('rank-too-low')
    expect(commandBar(10, {}, 'amsterdam', 'fluyt')).toBeUndefined()
    expect(commandBar(30, {}, 'seville', 'galleon')).toBe('no-patent')
    expect(commandBar(30, { spain: 25 }, 'seville', 'galleon')).toBeUndefined()
    expect(commandBar(29, { spain: 100 }, 'seville', 'galleon')).toBe('rank-too-low')
  })
})

describe('the yard and the rank', () => {
  const inAmsterdam = (level: number): GameState => {
    const game = createGame(3, { startPort: 'amsterdam' })
    const yards = createYards(1, createRng(1))
    return atLevel(
      { ...game, yards: { ...yards, amsterdam: { ...yards.amsterdam, stock: ['fluyt'] } } },
      level,
    )
  }

  it('will not sell, build or give a convoy a fluyt below the rank of captain', () => {
    expect(buyShipHere(inAmsterdam(9), 'fluyt')).toEqual({ ok: false, error: 'rank-too-low' })
    expect(orderShipHere(inAmsterdam(9), 'fluyt')).toEqual({ ok: false, error: 'rank-too-low' })
    expect(buyConvoyShipHere(inAmsterdam(9), 'fluyt', 'Ластівка')).toEqual({
      ok: false,
      error: 'rank-too-low',
    })
    expect(buyShipHere(inAmsterdam(10), 'fluyt').ok).toBe(true)
  })
})

describe('new ports', () => {
  it('teach something on the first call only', () => {
    const career = { xp: 0, skills: [] }
    const once = callAt(career, 'lisbon')
    expect(once.xp).toBe(NEW_PORT_XP)
    expect(callAt(once, 'lisbon')).toBe(once)
  })

  it('a new game counts the home port as called at', () => {
    expect(createGame(1, { startPort: 'lisbon' }).career.ports).toEqual(['lisbon'])
  })
})

describe('saves from before the 60 levels', () => {
  const load = async (career: { xp: number; skills: string[] }) => {
    const { loadGame, SAVE_KEY } = await import('../src/state/save.ts')
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    }
    const { career: _new, ...game } = createGame(4, { startPort: 'lisbon' })
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, career, version: 31 }))
    return loadGame(storage)?.career
  }

  it('keep the captain on his level, now on the longer road', async () => {
    // old level 10 asked 30 * 9^2.3 = 4,640 xp; level 11, 30 * 10^2.3 = 5,990
    const career = await load({ xp: 5315, skills: ['haggler'] })
    // the ranked skills of version 33 hand every point back
    expect(career?.skills).toEqual([])
    expect(career?.xp).toBeGreaterThan(xpForLevel(10))
    expect(career?.xp).toBeLessThan(xpForLevel(11))
    expect(career?.ports).toContain('lisbon')
  })

  it('a fresh captain stays fresh', async () => {
    expect((await load({ xp: 0, skills: [] }))?.xp).toBe(0)
  })
})
