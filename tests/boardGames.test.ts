import { describe, expect, it } from 'vitest'
import {
  MILL_MEN,
  MILL_QUIET,
  RIVAL_BESIEGERS,
  RIVAL_KINGS,
  RIVAL_MILLERS,
  RIVAL_RACERS,
  TABLUT_QUIET,
  TRICTRAC_DOUBLINGS,
  TRICTRAC_MEN,
} from '../src/data/boardGames.ts'
import type { PortId } from '../src/data/ports.ts'
import { PORT_GAME, type TavernGameId } from '../src/data/tavernGames.ts'
import {
  canFly,
  chooseMill,
  createMill,
  MILL_LINES,
  MILL_NEIGHBOURS,
  MILL_POINTS,
  millMoves,
  millWinner,
  playMill,
  type Mill,
} from '../src/engine/games/mill.ts'
import {
  chooseTablut,
  createTablut,
  playTablut,
  TABLUT_SQUARES,
  tablutCount,
  tablutMoves,
  tablutWinner,
  THRONE,
  waysOut,
  type Tablut,
} from '../src/engine/games/tablut.ts'
import {
  BAR,
  chooseTrictrac,
  createTrictrac,
  mayDouble,
  menAt,
  pipsOf,
  playTrictrac,
  trictracSteps,
  trictracWinner,
  type Trictrac,
} from '../src/engine/games/trictrac.ts'
import { createRng, type Rng } from '../src/engine/rng.ts'
import type { Side } from '../src/engine/games/side.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import { loadGame, SAVE_KEY, saveGame } from '../src/state/save.ts'
import {
  leaveTableHere,
  matchHere,
  moveHere,
  raiseBar,
  rivalPlaysHere,
  sitDownHere,
} from '../src/state/tavernGames.ts'

/** Dice that fall just so: each value is a side of a die. */
const falling = (...values: number[]): Rng => {
  const left = [...values]
  return () => ((left.shift() ?? 1) - 0.5) / 6
}

const SIDES = ['us', 'them'] as const

describe('the mill', () => {
  const on = (men: Record<number, 'u' | 't'>, rest: Partial<Mill> = {}): Mill => ({
    ...createMill('us'),
    hands: { us: 0, them: 0 },
    board: Array.from({ length: MILL_POINTS }, (_, point) => men[point] ?? '.').join(''),
    ...rest,
  })

  it('has sixteen lines, and neighbours that know each other', () => {
    expect(MILL_LINES).toHaveLength(16)
    for (const [point, next] of MILL_NEIGHBOURS.entries())
      for (const each of next) expect(MILL_NEIGHBOURS[each]).toContain(point)
    expect(MILL_NEIGHBOURS.flat()).toHaveLength(64)
  })

  it('lets the one who closed a mill take a man, but not from a mill', () => {
    const before = on({ 0: 'u', 1: 'u', 3: 'u', 4: 't', 5: 't', 6: 't', 16: 't', 8: 'u' })
    const closed = playMill(before, { kind: 'step', from: 3, to: 2 })
    expect(closed).toMatchObject({ turn: 'us', isTaking: true })
    expect(closed && millMoves(closed)).toEqual([{ kind: 'take', at: 16 }])
    const taken = closed && playMill(closed, { kind: 'take', at: 16 })
    expect(taken).toMatchObject({ turn: 'them', isTaking: false, quiet: 0 })
  })

  it('takes from a mill when there is nothing else', () => {
    const only = on({ 0: 'u', 1: 'u', 2: 'u', 4: 't', 5: 't', 6: 't' }, { isTaking: true })
    expect(millMoves(only)).toHaveLength(3)
  })

  it('lets three men fly, and nobody else', () => {
    const game = on({ 0: 'u', 9: 'u', 20: 'u', 4: 't', 5: 't', 14: 't', 16: 't' })
    expect(canFly(game, 'us')).toBe(true)
    expect(canFly(game, 'them')).toBe(false)
    expect(playMill(game, { kind: 'step', from: 0, to: 23 })).toBeDefined()
    expect(playMill({ ...game, turn: 'them' }, { kind: 'step', from: 4, to: 23 })).toBeUndefined()
  })

  it('is lost with two men or without a move, and counted after a long quiet', () => {
    expect(millWinner(on({ 0: 'u', 9: 'u', 4: 't', 5: 't', 14: 't' }))).toBe('them')
    const shut = on({ 0: 'u', 1: 't', 7: 't', 2: 'u', 3: 't', 4: 'u', 5: 't', 6: 'u', 9: 't' })
    expect(millWinner(shut)).toBe('them')
    const men = { 0: 'u', 9: 'u', 20: 'u', 22: 'u', 4: 't', 5: 't', 14: 't' } as const
    expect(millWinner(on(men, { quiet: MILL_QUIET }))).toBe('us')
    expect(millWinner(on(men, { quiet: MILL_QUIET - 1 }))).toBeUndefined()
  })

  it('makes every sailor play by the rules to an end', () => {
    for (const habits of Object.values(RIVAL_MILLERS))
      for (let seed = 1; seed < 6; seed++) {
        const random = createRng(seed)
        let game = createMill(seed % 2 ? 'us' : 'them')
        expect(game.hands).toEqual({ us: MILL_MEN, them: MILL_MEN })
        while (!millWinner(game)) {
          const move = chooseMill(game, habits, random)
          const next = move && playMill(game, move)
          if (!next) throw new Error('the sailor made a move the rules refuse')
          game = next
        }
      }
  })
})

describe('tablut', () => {
  const at = (row: number, col: number): number => row * 9 + col
  const on = (men: Record<number, 'k' | 'd' | 'a'>, rest: Partial<Tablut> = {}): Tablut => ({
    ...createTablut('us', 'us'),
    board: Array.from({ length: TABLUT_SQUARES }, (_, square) => men[square] ?? '.').join(''),
    ...rest,
  })

  it('starts with a king, eight guards and sixteen besiegers', () => {
    const { board } = createTablut('us', 'us')
    expect(board[THRONE]).toBe('k')
    expect(tablutCount(board, 'd')).toBe(8)
    expect(tablutCount(board, 'a')).toBe(16)
  })

  it('takes a man between two, and lets a man step in between unharmed', () => {
    const game = on({ [at(4, 4)]: 'k', [at(2, 2)]: 'a', [at(2, 1)]: 'd', [at(5, 3)]: 'd' })
    const taken = playTablut(game, { from: at(5, 3), to: at(2, 3) })
    expect(taken?.board[at(2, 2)]).toBe('.')
    const brave = on(
      { [at(4, 4)]: 'k', [at(2, 1)]: 'd', [at(2, 3)]: 'd', [at(6, 2)]: 'a', [at(7, 7)]: 'a' },
      { turn: 'them' },
    )
    expect(playTablut(brave, { from: at(6, 2), to: at(2, 2) })?.board[at(2, 2)]).toBe('a')
  })

  it('takes the king between two in the open, three beside the throne, four on it', () => {
    const open = on({ [at(2, 2)]: 'k', [at(2, 1)]: 'a', [at(6, 3)]: 'a' }, { turn: 'them' })
    const caught = playTablut(open, { from: at(6, 3), to: at(2, 3) })
    expect(caught && tablutWinner(caught)).toBe('them')
    const beside = { [at(3, 4)]: 'k', [at(3, 3)]: 'a', [at(6, 5)]: 'a' } as const
    const held = playTablut(on(beside, { turn: 'them' }), { from: at(6, 5), to: at(3, 5) })
    expect(held && tablutWinner(held)).toBeUndefined()
    const shut = on({ ...beside, [at(2, 4)]: 'a' }, { turn: 'them' })
    const lost = playTablut(shut, { from: at(6, 5), to: at(3, 5) })
    expect(lost && tablutWinner(lost)).toBe('them')
  })

  it('closes the empty throne to all and the camps to the king', () => {
    const game = on({ [at(4, 2)]: 'k', [at(8, 8)]: 'a' })
    const reached = tablutMoves(game).map(({ to }) => to)
    expect(reached).toContain(at(4, 3))
    expect(reached).not.toContain(THRONE)
    expect(reached).not.toContain(at(4, 5))
    expect(reached).not.toContain(at(4, 1))
    expect(reached).toContain(at(0, 2))
  })

  it('counts the ways out and ends at the edge', () => {
    const game = on({ [at(2, 2)]: 'k', [at(5, 2)]: 'a', [at(2, 6)]: 'a' })
    expect(waysOut(game.board)).toBe(2)
    const out = playTablut(game, { from: at(2, 2), to: at(0, 2) })
    expect(out && tablutWinner(out)).toBe('us')
    expect(out && tablutWinner({ ...out, king: 'them' })).toBe('them')
    expect(tablutWinner({ ...game, quiet: TABLUT_QUIET })).toBe('draw')
  })

  it('makes every sailor play either side by the rules to an end', () => {
    for (const skill of ['boy', 'sailor', 'boatswain'] as const)
      for (let seed = 1; seed < 6; seed++) {
        const random = createRng(seed)
        let game = createTablut(seed % 2 ? 'us' : 'them', 'them')
        while (!tablutWinner(game)) {
          const habits = (game.turn === 'them' ? RIVAL_KINGS : RIVAL_BESIEGERS)[skill]
          const move = chooseTablut(game, habits, random)
          const next = move && playTablut(game, move)
          if (!next) throw new Error('the sailor made a move the rules refuse')
          game = next
        }
      }
  })
})

describe('trictrac', () => {
  const on = (men: Record<number, number>, rest: Partial<Trictrac> = {}): Trictrac => ({
    ...createTrictrac('us'),
    points: Array.from({ length: 24 }, (_, point) => men[point] ?? 0),
    ...rest,
  })

  it('starts level, seven men a side', () => {
    const game = createTrictrac('us')
    expect(pipsOf(game, 'us')).toBe(pipsOf(game, 'them'))
    for (const side of SIDES)
      expect(game.points.reduce((sum, _, point) => sum + menAt(game.points, point, side), 0)).toBe(
        TRICTRAC_MEN,
      )
  })

  it('plays a double four times', () => {
    expect(playTrictrac(createTrictrac('us'), { kind: 'throw' }, falling(1, 1))?.left).toEqual([
      1, 1, 1, 1,
    ])
  })

  it('hits a lone man and shuts out a pair', () => {
    const game = on({ 10: 1, 7: -1, 6: -2 }, { left: [3, 4], dice: [3, 4] })
    expect(trictracSteps(game).map(({ die }) => die)).toEqual([3])
    const hit = playTrictrac(game, { kind: 'step', from: 10, die: 3 }, falling())
    expect(hit?.bar.them).toBe(1)
    expect(hit?.points[7]).toBe(1)
    expect(hit?.last?.isHit).toBe(true)
  })

  it('brings a man in from the bar before anything else', () => {
    const game = on({ 10: 3 }, { left: [2, 5], dice: [2, 5], bar: { us: 1, them: 0 } })
    expect(trictracSteps(game)).toEqual([
      { from: BAR, die: 2, to: 22 },
      { from: BAR, die: 5, to: 19 },
    ])
    const shut = on({ 22: -2, 19: -2, 10: 3 }, { bar: { us: 1, them: 0 } })
    const stuck = playTrictrac(shut, { kind: 'throw' }, falling(2, 5))
    expect(stuck).toMatchObject({ turn: 'them', left: [], last: { isStuck: true } })
  })

  it('makes a player use both dice where he can', () => {
    // The five alone would leave no way to play the two.
    const game = on({ 12: 1, 5: -2, 3: -2, 10: 0 }, { left: [5, 2], dice: [5, 2] })
    expect(trictracSteps(game).map(({ die }) => die)).toEqual([5])
  })

  it('bears men off only from home, the farthest with a die too high', () => {
    const away = on({ 7: 1, 1: 6 }, { left: [6, 5], dice: [6, 5] })
    expect(trictracSteps(away).every(({ from }) => from === 7)).toBe(true)
    const home = on({ 3: 1, 1: 1 }, { left: [6], dice: [6, 1], off: { us: 5, them: 0 } })
    expect(trictracSteps(home)).toEqual([{ from: 3, die: 6, to: undefined }])
    const last = on({ 1: 1 }, { left: [2], dice: [2, 1], off: { us: 6, them: 0 } })
    const done = playTrictrac(last, { kind: 'step', from: 1, die: 2 }, falling())
    expect(done && trictracWinner(done)).toBe('us')
  })

  it('passes the right to double to the one who took the last doubling', () => {
    const asked = playTrictrac(createTrictrac('us'), { kind: 'double' }, falling())
    expect(asked).toMatchObject({ turn: 'them', isAsked: true, doublings: 0 })
    expect(asked && playTrictrac(asked, { kind: 'throw' }, falling(1, 2))).toBeUndefined()
    const taken = asked && playTrictrac(asked, { kind: 'accept' }, falling())
    expect(taken).toMatchObject({ turn: 'us', isAsked: false, doublings: 1, doubler: 'them' })
    expect(taken && mayDouble(taken)).toBe(false)
    expect(taken && mayDouble({ ...taken, turn: 'them' })).toBe(true)
    expect(taken && mayDouble({ ...taken, turn: 'them', doublings: TRICTRAC_DOUBLINGS })).toBe(
      false,
    )
    const refused = asked && playTrictrac(asked, { kind: 'yield' }, falling())
    expect(refused && trictracWinner(refused)).toBe('us')
  })

  it('makes every sailor play by the rules to an end', () => {
    for (const habits of Object.values(RIVAL_RACERS))
      for (let seed = 1; seed < 12; seed++) {
        const random = createRng(seed)
        let game = createTrictrac(seed % 2 ? 'us' : 'them')
        while (!trictracWinner(game)) {
          const next = playTrictrac(game, chooseTrictrac(game, habits, random, true), random)
          if (!next) throw new Error('the sailor made a move the rules refuse')
          game = next
          for (const side of SIDES)
            expect(
              game.points.reduce((sum, _, point) => sum + menAt(game.points, point, side), 0) +
                game.bar[side] +
                game.off[side],
            ).toBe(TRICTRAC_MEN)
        }
      }
  })
})

const seatedIn = (portId: PortId, king: Side = 'us', gold = 500): GameState => {
  const game = createGame(7)
  const outcome = sitDownHere(
    {
      ...game,
      location: { kind: 'port', portId },
      player: { ...game.player, gold },
      games: { boards: [], learned: ['mill', 'tablut', 'trictrac'], purses: {}, opens: 'us' },
    },
    15,
    king,
  )
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.state
}

const ourMove = (state: GameState): GameState => {
  const match = matchHere(state)
  const random = createRng(1)
  if (match?.gameId === 'mill') {
    const move = chooseMill(match.table, RIVAL_MILLERS.boatswain, random)
    return move ? moveHere(state, { gameId: 'mill', move }) : state
  }
  if (match?.gameId === 'tablut') {
    const move = chooseTablut(match.table, RIVAL_KINGS.boatswain, random)
    return move ? moveHere(state, { gameId: 'tablut', move }) : state
  }
  if (match?.gameId === 'trictrac')
    return moveHere(state, {
      gameId: 'trictrac',
      move: chooseTrictrac(match.table, RIVAL_RACERS.boatswain, random, false),
    })
  throw new Error('no board here')
}

const goOn = (state: GameState): GameState =>
  matchHere(state)?.table.turn === 'us' ? ourMove(state) : rivalPlaysHere(state)

const storage = () => {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

const PORTS_OF_STAGE = [
  ['gdansk', 'mill'],
  ['bergen', 'tablut'],
  ['amsterdam', 'trictrac'],
] as const satisfies readonly (readonly [PortId, TavernGameId])[]

describe.each(PORTS_OF_STAGE)('the table in %s', (portId, gameId) => {
  it('plays its own game to a settled end', () => {
    expect(PORT_GAME[portId]).toBe(gameId)
    let state = seatedIn(portId)
    for (let i = 0; i < 600 && !matchHere(state)?.end; i++) state = goOn(state)
    const match = matchHere(state)
    const winner = match?.end?.winner
    expect(winner).toBeDefined()
    const change = winner === 'us' ? 1 : winner === 'draw' ? 0 : -1
    expect(state.player.gold).toBe(500 + change * (match?.stake ?? 0))
    expect(matchHere(leaveTableHere(state))).toBeUndefined()
  })

  it('goes on after a reload exactly as it would have', () => {
    const played = goOn(goOn(seatedIn(portId)))
    const box = storage()
    saveGame(box, played)
    const loaded = loadGame(box)
    expect(loaded?.games).toEqual(played.games)
    expect(loaded && goOn(loaded).games).toEqual(goOn(played).games)
  })

  it('clears away a damaged table, not the save', () => {
    const played = ourMove(seatedIn(portId))
    const text = JSON.stringify(played)
      .replace(/"board":"/, '"board":"x')
      .replace(/"left":\[/, '"left":[9,')
      .replace('9,]', '9]')
    const box = storage()
    box.setItem(SAVE_KEY, text)
    const loaded = loadGame(box)
    expect(loaded?.player.gold).toBe(played.player.gold)
    expect(loaded?.games?.match).toBeUndefined()
  })
})

it('gives the king to the side the player chose', () => {
  const match = matchHere(seatedIn('bergen', 'them'))
  expect(match?.gameId === 'tablut' && match.table.king).toBe('them')
})

describe('a doubled stake', () => {
  const doubling = { gameId: 'trictrac', move: { kind: 'double' } } as const

  it('is laid down when the doubling is taken, and settled whole', () => {
    const asked = moveHere(seatedIn('amsterdam'), doubling)
    expect(asked.player.gold).toBe(485)
    // From a level start nobody but a frightened boy refuses.
    const answered = rivalPlaysHere(asked)
    const match = matchHere(answered)
    if (match?.end) {
      expect(answered.player.gold).toBe(515)
      return
    }
    expect(match?.stake).toBe(30)
    expect(answered.player.gold).toBe(470)
    const lost = leaveTableHere(answered)
    expect(lost.player.gold).toBe(470)
  })

  it('cannot be asked for without the money on both sides', () => {
    const poor = seatedIn('amsterdam', 'us', 20)
    const match = matchHere(poor)
    expect(match && raiseBar(poor, match)).toBe('not-enough-gold')
    expect(moveHere(poor, doubling)).toBe(poor)
    const rich = seatedIn('amsterdam')
    const dry: GameState = {
      ...rich,
      games: {
        boards: [],
        learned: [],
        ...rich.games,
        purses: { amsterdam: { day: rich.day, gold: 20 } },
      },
    }
    const dryMatch = matchHere(dry)
    expect(dryMatch && raiseBar(dry, dryMatch)).toBe('purse-empty')
    expect(moveHere(dry, doubling)).toBe(dry)
  })
})
