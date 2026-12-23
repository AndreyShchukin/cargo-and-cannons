import { describe, expect, it } from 'vitest'
import {
  EXTRA_TURNS,
  MORRA_GOAL,
  RIVAL_FACES,
  RIVAL_HEADS,
  SEVENS_COUNTERS,
  SEVENS_THROWS,
  ZARA_RETHROWS,
  ZARA_TURNS,
} from '../src/data/chanceGames.ts'
import type { PortId } from '../src/data/ports.ts'
import { PORT_GAME, type TavernGameId } from '../src/data/tavernGames.ts'
import { createMorra, morraWinner, playMorra, type Morra } from '../src/engine/games/morra.ts'
import {
  chooseSevens,
  createSevens,
  gainIn,
  playSevens,
  sevensWinner,
  type Sevens,
} from '../src/engine/games/sevens.ts'
import { leaderAfter } from '../src/engine/games/side.ts'
import {
  bestKeep,
  callChance,
  chooseZara,
  createZara,
  hitChance,
  playZara,
  zaraWinner,
  type Zara,
} from '../src/engine/games/zara.ts'
import { createRng, type Rng } from '../src/engine/rng.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'
import {
  chanceHere,
  leaveTableHere,
  matchHere,
  rivalPlaysHere,
  sitDownHere,
} from '../src/state/tavernGames.ts'

/** Dice that fall just so: each value is a side of a die. */
const falling = (...values: number[]): Rng => {
  const left = [...values]
  return () => ((left.shift() ?? 1) - 0.5) / 6
}

describe('morra', () => {
  const game = (rest: Partial<Morra> = {}): Morra => ({
    ...createMorra(RIVAL_FACES.boy, createRng(3)),
    ...rest,
  })

  it('gives a point to the one who alone called the sum', () => {
    const before = game({ fingers: 4 })
    // A guess drawn from 0.99 is five, so he calls nine.
    const high: Rng = () => 0.99
    expect(playMorra(before, { fingers: 2, call: 6 }, RIVAL_FACES.boy, high)?.points).toEqual({
      us: 1,
      them: 0,
    })
    expect(playMorra(before, { fingers: 5, call: 8 }, RIVAL_FACES.boy, high)?.points).toEqual({
      us: 0,
      them: 1,
    })
    expect(playMorra(before, { fingers: 5, call: 9 }, RIVAL_FACES.boy, high)?.points).toEqual({
      us: 0,
      them: 0,
    })
  })

  it('refuses fingers no hand has and sums that cannot be', () => {
    const play = (fingers: number, call: number) =>
      playMorra(game(), { fingers, call }, RIVAL_FACES.boy, createRng(1))
    expect(play(0, 3)).toBeUndefined()
    expect(play(6, 8)).toBeUndefined()
    expect(play(3, 3)).toBeUndefined()
    expect(play(3, 9)).toBeUndefined()
    expect(play(2.5, 5)).toBeUndefined()
  })

  it('stops at the goal', () => {
    const over = game({ points: { us: MORRA_GOAL, them: 1 } })
    expect(morraWinner(over)).toBe('us')
    expect(playMorra(over, { fingers: 1, call: 2 }, RIVAL_FACES.boy, createRng(1))).toBeUndefined()
  })

  it('lets the eyes of the boy betray him more often than those of the boatswain', () => {
    const honest = (face: { tell: number; heed: number }): number => {
      const random = createRng(11)
      let kept = createMorra(face, random)
      let count = 0
      for (let i = 0; i < 400; i++) {
        const size = kept.fingers < 3 ? 0 : kept.fingers === 3 ? 1 : 2
        if (kept.habit[size] === kept.glance) count += 1
        const next = playMorra(kept, { fingers: 1, call: 6 }, face, random)
        if (!next) throw new Error('the round was not played')
        kept = { ...next, points: { us: 0, them: 0 } }
      }
      return count / 400
    }
    expect(honest(RIVAL_FACES.boy)).toBeGreaterThan(0.85)
    expect(honest(RIVAL_FACES.boatswain)).toBeLessThan(0.7)
  })
})

describe('zara', () => {
  const opened = createZara('us')

  it('keeps what was won in the pot until it is taken', () => {
    const hit = playZara(opened, { kind: 'call', sum: 10 }, falling(2, 3, 5))
    expect(hit).toMatchObject({ turn: 'us', pot: 3, points: { us: 0 } })
    expect(hit?.called).toBeUndefined()
    const banked = hit && playZara(hit, { kind: 'bank' }, falling())
    expect(banked).toMatchObject({ turn: 'them', pot: 0, turns: 1, points: { us: 3, them: 0 } })
  })

  it('throws only the dice that were not left lying', () => {
    const missed = playZara(opened, { kind: 'call', sum: 18 }, falling(6, 1, 6))
    const again =
      missed && playZara(missed, { kind: 'rethrow', keep: [true, false, true] }, falling(6))
    expect(again).toMatchObject({ dice: [6, 6, 6], pot: 14 })
  })

  it('takes the whole pot when the last throw misses', () => {
    let game: Zara | undefined = { ...opened, pot: 9 }
    game = playZara(game, { kind: 'call', sum: 18 }, falling(1, 1, 1))
    for (let i = 0; i < ZARA_RETHROWS; i++)
      game =
        game && playZara(game, { kind: 'rethrow', keep: [false, false, false] }, falling(1, 1, 1))
    expect(game).toMatchObject({
      turn: 'them',
      pot: 0,
      points: { us: 0 },
      last: { isMissed: true },
    })
  })

  it('refuses moves out of turn', () => {
    expect(playZara(opened, { kind: 'bank' }, falling())).toBeUndefined()
    expect(playZara(opened, { kind: 'call', sum: 2 }, falling())).toBeUndefined()
    expect(playZara(opened, { kind: 'rethrow', keep: [true, true, false] }, falling())).toBe(
      undefined,
    )
    const called = playZara(opened, { kind: 'call', sum: 18 }, falling(1, 1, 1))
    expect(called && playZara(called, { kind: 'call', sum: 9 }, falling())).toBeUndefined()
    expect(
      called && playZara(called, { kind: 'rethrow', keep: [true, true, true] }, falling()),
    ).toBe(undefined)
  })

  it('knows the chances', () => {
    expect(hitChance(18, [6, 6, 1], 1)).toBeCloseTo(1 / 6)
    expect(hitChance(10, [2, 3, 5], 0)).toBe(1)
    expect(bestKeep(18, [6, 6, 1], 1)).toEqual([true, true, false])
    expect(callChance(10)).toBeGreaterThan(callChance(5))
    expect(callChance(3)).toBeCloseTo(callChance(18))
  })
})

describe('sevens', () => {
  const rooms = (filled: Record<number, number>): number[] =>
    Array.from({ length: 13 }, (_, room) => filled[room] ?? 0)

  it('pays and takes as the rooms say', () => {
    const board = rooms({ 5: 2, 7: 4, 9: 1 })
    expect(gainIn(board, 5)).toBe(1)
    expect(gainIn(board, 6)).toBe(-1)
    expect(gainIn(board, 7)).toBe(-1)
    expect(gainIn(board, 4)).toBe(0)
    expect(gainIn(board, 2)).toBe(3)
    expect(gainIn(board, 12)).toBe(7)
  })

  it('never makes or loses a counter', () => {
    for (let seed = 1; seed < 40; seed++) {
      const random = createRng(seed)
      let game: Sevens = createSevens(seed % 2 ? 'us' : 'them')
      while (!sevensWinner(game)) {
        const next = playSevens(game, chooseSevens(game, RIVAL_HEADS.sailor, random), random)
        if (!next) throw new Error('the sailor made a move the rules refuse')
        game = next
        const lying = game.rooms.reduce((sum, each) => sum + each, 0)
        expect(lying + game.counters.us + game.counters.them).toBe(2 * SEVENS_COUNTERS)
      }
    }
  })

  it('charges a counter for throwing one die again', () => {
    const thrown = playSevens(createSevens('us'), { kind: 'throw' }, falling(3, 5))
    expect(thrown).toMatchObject({ dice: [3, 5], isOpen: true, counters: { us: SEVENS_COUNTERS } })
    const nudged = thrown && playSevens(thrown, { kind: 'nudge', die: 0 }, falling(4))
    // One paid into the seven, one taken by the empty nine.
    expect(nudged).toMatchObject({ dice: [4, 5], counters: { us: SEVENS_COUNTERS - 2 } })
    expect(nudged?.rooms[7]).toBe(1)
    expect(nudged?.rooms[9]).toBe(1)
  })

  it('makes one throw a must and three the most', () => {
    expect(playSevens(createSevens('us'), { kind: 'pass' }, falling())).toBeUndefined()
    let game: Sevens | undefined = createSevens('us')
    for (let i = 0; i < SEVENS_THROWS; i++) {
      expect(game?.turn).toBe('us')
      game = game && playSevens(game, { kind: 'throw' }, falling(2, 2))
      game = game && playSevens(game, { kind: 'accept' }, falling())
    }
    expect(game).toMatchObject({ turn: 'them', throws: 0, turns: 1 })
  })

  it('does not let the last counter be spent on another try', () => {
    const poor: Sevens = {
      ...createSevens('us'),
      counters: { us: 1, them: 23 },
      dice: [3, 3],
      isOpen: true,
      throws: 1,
    }
    expect(playSevens(poor, { kind: 'nudge', die: 0 }, falling(1))).toBeUndefined()
    const broke = playSevens(poor, { kind: 'accept' }, falling())
    expect(broke && sevensWinner(broke)).toBe('them')
  })
})

it('sends level dice games into extra turns, but not for ever', () => {
  const level = { us: 5, them: 5 }
  expect(leaderAfter(2 * ZARA_TURNS, ZARA_TURNS, level)).toBeUndefined()
  expect(leaderAfter(2 * ZARA_TURNS + 1, ZARA_TURNS, { us: 9, them: 5 })).toBeUndefined()
  expect(leaderAfter(2 * ZARA_TURNS + 2, ZARA_TURNS, { us: 9, them: 5 })).toBe('us')
  expect(leaderAfter(2 * (ZARA_TURNS + EXTRA_TURNS), ZARA_TURNS, level)).toBe('draw')
})

it('makes every sailor play zara to an end by the rules', () => {
  for (const heads of Object.values(RIVAL_HEADS))
    for (let seed = 1; seed < 8; seed++) {
      const random = createRng(seed)
      let game = createZara('them')
      while (!zaraWinner(game)) {
        const next = playZara(game, chooseZara(game, heads, random), random)
        if (!next) throw new Error('the sailor made a move the rules refuse')
        game = next
      }
    }
})

const seatedIn = (portId: PortId): GameState => {
  const game = createGame(7)
  const outcome = sitDownHere(
    {
      ...game,
      location: { kind: 'port', portId },
      player: { ...game.player, gold: 500 },
      games: { boards: [], learned: ['morra', 'zara', 'sevens'], purses: {}, opens: 'us' },
    },
    15,
  )
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.state
}

const ourMove = (state: GameState): GameState => {
  const match = matchHere(state)
  const random = createRng(1)
  switch (match?.gameId) {
    case 'morra':
      return chanceHere(state, { gameId: 'morra', move: { fingers: 2, call: 5 } })
    case 'zara':
      return chanceHere(state, {
        gameId: 'zara',
        move: chooseZara(match.table, RIVAL_HEADS.boatswain, random),
      })
    case 'sevens':
      return chanceHere(state, {
        gameId: 'sevens',
        move: chooseSevens(match.table, RIVAL_HEADS.boatswain, random),
      })
    default:
      throw new Error('no game of chance here')
  }
}

const storage = () => {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

const PORTS_OF_STAGE = [
  ['genoa', 'morra'],
  ['venice', 'zara'],
  ['lubeck', 'sevens'],
] as const satisfies readonly (readonly [PortId, TavernGameId])[]

describe.each(PORTS_OF_STAGE)('the table in %s', (portId, gameId) => {
  it('plays its own game to a settled end', () => {
    expect(PORT_GAME[portId]).toBe(gameId)
    let state = seatedIn(portId)
    for (let i = 0; i < 400 && !matchHere(state)?.end; i++)
      state = matchHere(state)?.table.turn === 'us' ? ourMove(state) : rivalPlaysHere(state)
    const end = matchHere(state)?.end
    expect(end).toBeDefined()
    expect(state.player.gold).toBe(end?.winner === 'us' ? 515 : end?.winner === 'draw' ? 500 : 485)
    expect(matchHere(leaveTableHere(state))).toBeUndefined()
  })

  it('goes on after a reload exactly as it would have', () => {
    const played = ourMove(seatedIn(portId))
    const box = storage()
    saveGame(box, played)
    const loaded = loadGame(box)
    expect(loaded?.games).toEqual(played.games)
    const goOn = (state: GameState) =>
      matchHere(state)?.table.turn === 'us' ? ourMove(state) : rivalPlaysHere(state)
    expect(loaded && goOn(loaded).games).toEqual(goOn(played).games)
  })

  it('ignores a move of another game', () => {
    const state = seatedIn(portId)
    const strange =
      gameId === 'zara'
        ? ({ gameId: 'sevens', move: { kind: 'throw' } } as const)
        : ({ gameId: 'zara', move: { kind: 'call', sum: 10 } } as const)
    expect(chanceHere(state, strange)).toBe(state)
  })

  it('clears away a damaged table, not the save', () => {
    const played = ourMove(seatedIn(portId))
    const text = JSON.stringify(played).replace(/"(habit|dice)":\[/, '"$1":[9,')
    const box = storage()
    box.setItem(SAVE_KEY, text)
    const loaded = loadGame(box)
    expect(loaded?.player.gold).toBe(played.player.gold)
    expect(loaded?.games?.match).toBeUndefined()
  })
})
