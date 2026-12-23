import { QUIET_MOVES } from '../../data/tavernGames.ts'
import type { Rng } from '../rng.ts'

/**
 * Alquerque de doce, the ancestor of draughts: twelve men a side on a board
 * of 5 × 5 points. Points are numbered row by row from the rival's side, so
 * 0-4 is his back row and 20-24 the player's.
 */
export type Side = 'us' | 'them'

export const SIZE = 5
export const POINTS = SIZE * SIZE

/** One letter a point: `u` ours, `t` theirs, `.` empty. */
export type Board = string

export type Alquerque = {
  board: Board
  turn: Side
  /** The man in the middle of a run of jumps: only he may move, and he must. */
  jumping?: number
  /** Moves in a row without a capture, both sides' together. */
  quiet: number
}

export type Move = {
  from: number
  to: number
  /** The point of the man jumped over, if the move captures. */
  over?: number
}

export type Winner = Side | 'draw'

const MARK = { us: 'u', them: 't' } as const satisfies Record<Side, string>

export const otherSide = (side: Side): Side => (side === 'us' ? 'them' : 'us')

/** Each side fills its two rows and the two points at its right hand in the middle row. */
export const createAlquerque = (first: Side = 'us'): Alquerque => ({
  board: 'tttttttttttt.uuuuuuuuuuuu',
  turn: first,
  quiet: 0,
})

const pointAt = (row: number, col: number): number | undefined =>
  row >= 0 && row < SIZE && col >= 0 && col < SIZE ? row * SIZE + col : undefined

export const rowOf = (point: number): number => Math.floor(point / SIZE)
export const colOf = (point: number): number => point % SIZE

/** A line leaving a point: the next point along it, and the one beyond if there is one. */
type Line = { next: number; beyond: number | undefined; rows: number }

/** Every point has lines along its row and column; every other one has diagonals too. */
const LINES: readonly (readonly Line[])[] = Array.from({ length: POINTS }, (_, point) => {
  const row = rowOf(point)
  const col = colOf(point)
  const lines: Line[] = []
  for (const rows of [-1, 0, 1]) {
    for (const cols of [-1, 0, 1]) {
      if (rows === 0 && cols === 0) continue
      if (rows !== 0 && cols !== 0 && (row + col) % 2 !== 0) continue
      const next = pointAt(row + rows, col + cols)
      if (next === undefined) continue
      lines.push({ next, beyond: pointAt(row + 2 * rows, col + 2 * cols), rows })
    }
  }
  return lines
})

/** The points joined to this one by a line, for drawing the board. */
export const neighboursOf = (point: number): number[] =>
  (LINES[point] ?? []).map(({ next }) => next)

export const ownerAt = (board: Board, point: number): Side | undefined => {
  const mark = board[point]
  return mark === MARK.us ? 'us' : mark === MARK.them ? 'them' : undefined
}

export const countOf = (board: Board, side: Side): number => {
  let count = 0
  for (const mark of board) if (mark === MARK[side]) count++
  return count
}

const jumpsFrom = (board: Board, from: number, side: Side): Move[] => {
  const enemy = MARK[otherSide(side)]
  const jumps: Move[] = []
  for (const { next, beyond } of LINES[from] ?? [])
    if (beyond !== undefined && board[next] === enemy && board[beyond] === '.')
      jumps.push({ from, to: beyond, over: next })
  return jumps
}

/** Our men climb towards row 0, theirs come down towards row 4; nobody steps back. */
const stepsFrom = (board: Board, from: number, side: Side): Move[] => {
  const back = side === 'us' ? 1 : -1
  const steps: Move[] = []
  for (const { next, rows } of LINES[from] ?? [])
    if (rows !== back && board[next] === '.') steps.push({ from, to: next })
  return steps
}

/** Every move the side to play may make; captures shut out quiet moves. */
export const movesIn = ({ board, turn, jumping }: Alquerque): Move[] => {
  if (jumping !== undefined) return jumpsFrom(board, jumping, turn)
  const men: number[] = []
  for (let point = 0; point < POINTS; point++) if (board[point] === MARK[turn]) men.push(point)
  const jumps = men.flatMap((from) => jumpsFrom(board, from, turn))
  return jumps.length > 0 ? jumps : men.flatMap((from) => stepsFrom(board, from, turn))
}

const withMark = (board: Board, point: number, mark: string): Board =>
  board.slice(0, point) + mark + board.slice(point + 1)

/** The game after a move known to be allowed. A jump that can go on keeps the turn. */
const moved = (game: Alquerque, { from, to, over }: Move): Alquerque => {
  const { turn } = game
  let board = withMark(withMark(game.board, from, '.'), to, MARK[turn])
  if (over === undefined) return { board, turn: otherSide(turn), quiet: game.quiet + 1 }
  board = withMark(board, over, '.')
  if (jumpsFrom(board, to, turn).length > 0) return { board, turn, jumping: to, quiet: 0 }
  return { board, turn: otherSide(turn), quiet: 0 }
}

/** The game after the move, or undefined if the rules forbid it. */
export const playMove = (game: Alquerque, from: number, to: number): Alquerque | undefined => {
  if (winnerOf(game)) return undefined
  const move = movesIn(game).find((each) => each.from === from && each.to === to)
  return move && moved(game, move)
}

/** Who has won, `draw`, or undefined while the game goes on. */
export const winnerOf = (game: Alquerque): Winner | undefined => {
  const us = countOf(game.board, 'us')
  const them = countOf(game.board, 'them')
  if (us === 0) return 'them'
  if (them === 0) return 'us'
  if (game.quiet >= QUIET_MOVES) return us === them ? 'draw' : us > them ? 'us' : 'them'
  return movesIn(game).length === 0 ? otherSide(game.turn) : undefined
}

const WON = 10_000

/** How good the game looks for the side to play: men first, then room to move. */
const worth = (game: Alquerque): number =>
  (countOf(game.board, game.turn) - countOf(game.board, otherSide(game.turn))) * 100 +
  movesIn(game).length

/** Looks `depth` moves ahead (a run of jumps counts as one) and scores the game for the side to play. */
const search = (game: Alquerque, depth: number, floor: number, ceiling: number): number => {
  const winner = winnerOf(game)
  if (winner) return winner === 'draw' ? 0 : winner === game.turn ? WON + depth : -WON - depth
  if (depth <= 0 && game.jumping === undefined) return worth(game)
  let best = -Infinity
  for (const move of movesIn(game)) {
    best = Math.max(best, scoreOf(game, move, depth, Math.max(floor, best), ceiling))
    if (best >= ceiling) break
  }
  return best
}

const scoreOf = (
  game: Alquerque,
  move: Move,
  depth: number,
  floor: number,
  ceiling: number,
): number => {
  const next = moved(game, move)
  return next.turn === game.turn
    ? search(next, depth, floor, ceiling)
    : -search(next, depth - 1, -ceiling, -floor)
}

/**
 * The move a player who looks `depth` moves ahead would make, or a careless
 * one every `slip` times. Equal moves are told apart by the draw.
 */
export const chooseMove = (
  game: Alquerque,
  { depth, slip }: { depth: number; slip: number },
  random: Rng,
): Move | undefined => {
  const moves = movesIn(game)
  const careless = random() < slip
  const pick = random()
  if (careless || moves.length === 1) return moves[Math.floor(pick * moves.length)]
  const scored = moves.map((move) => ({
    move,
    score: scoreOf(game, move, depth, -Infinity, Infinity),
  }))
  const best = Math.max(...scored.map(({ score }) => score))
  const equals = scored.filter(({ score }) => score === best)
  return equals[Math.floor(pick * equals.length)]?.move
}
