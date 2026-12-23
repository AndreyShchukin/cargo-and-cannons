import { FLYING_MEN, MILL_MEN, MILL_QUIET } from '../../data/boardGames.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/**
 * The mill, nine men's morris: three squares one inside another, joined in the
 * middle of their sides. Points are numbered ring by ring from the outer one,
 * each clockwise from its far left corner, so odd points are middles.
 */
export const MILL_POINTS = 24

export type MillMove =
  | { kind: 'place'; to: number }
  | { kind: 'step'; from: number; to: number }
  /** Takes a man off after three in a row. */
  | { kind: 'take'; at: number }

export type Mill = {
  /** One letter a point: `u` ours, `t` theirs, `.` empty. */
  board: string
  turn: Side
  /** Men not yet on the board. */
  hands: Record<Side, number>
  /** The side to play has just closed a mill and must take a man. */
  isTaking: boolean
  /** Moves in a row without a capture, both sides' together. */
  quiet: number
}

const MARK = { us: 'u', them: 't' } as const satisfies Record<Side, string>

export const createMill = (first: Side): Mill => ({
  board: '.'.repeat(MILL_POINTS),
  turn: first,
  hands: { us: MILL_MEN, them: MILL_MEN },
  isTaking: false,
  quiet: 0,
})

/** Four sides of every ring and four lines across the rings. */
export const MILL_LINES: readonly (readonly [number, number, number])[] = [
  ...[0, 8, 16].flatMap((ring) =>
    [0, 2, 4, 6].map(
      (corner) => [ring + corner, ring + corner + 1, ring + ((corner + 2) % 8)] as const,
    ),
  ),
  ...[1, 3, 5, 7].map((middle) => [middle, middle + 8, middle + 16] as const),
]

const LINES_OF = Array.from({ length: MILL_POINTS }, (_, point) =>
  MILL_LINES.filter((line) => line.includes(point)),
)

/** Points one step along a line from each point. */
export const MILL_NEIGHBOURS: readonly (readonly number[])[] = LINES_OF.map((lines, point) =>
  lines.flatMap(([a, b, c]) => (point === b ? [a, c] : [b])),
)

/** Column and row of a point on a board of 7 × 7 lines, from its far left corner. */
export const millPlace = (point: number): { col: number; row: number } => {
  const ring = Math.floor(point / 8)
  const reach = 3 - ring
  const [x, z] = (
    [
      [-1, -1],
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
    ] as const
  )[point % 8] ?? [0, 0]
  return { col: 3 + x * reach, row: 3 + z * reach }
}

export const menOn = (board: string, side: Side): number => {
  let count = 0
  for (const mark of board) if (mark === MARK[side]) count++
  return count
}

const inMill = (board: string, point: number): boolean =>
  (LINES_OF[point] ?? []).some((line) => line.every((each) => board[each] === board[point]))

const pointsOf = (board: string, mark: string): number[] => {
  const points: number[] = []
  for (let point = 0; point < MILL_POINTS; point++) if (board[point] === mark) points.push(point)
  return points
}

export const canFly = ({ board, hands }: Mill, side: Side): boolean =>
  hands[side] === 0 && menOn(board, side) <= FLYING_MEN

/** Every move the side to play may make. */
export const millMoves = (game: Mill): MillMove[] => {
  const { board, turn, hands, isTaking } = game
  if (isTaking) {
    const men = pointsOf(board, MARK[otherSide(turn)])
    // A man in a mill is safe while there are others.
    const loose = men.filter((point) => !inMill(board, point))
    return (loose.length > 0 ? loose : men).map((at) => ({ kind: 'take', at }))
  }
  const empty = pointsOf(board, '.')
  if (hands[turn] > 0) return empty.map((to) => ({ kind: 'place', to }))
  const isFlying = canFly(game, turn)
  return pointsOf(board, MARK[turn]).flatMap((from) =>
    (isFlying ? empty : (MILL_NEIGHBOURS[from] ?? []).filter((to) => board[to] === '.')).map(
      (to) => ({ kind: 'step', from, to }) as const,
    ),
  )
}

const withMark = (board: string, point: number, mark: string): string =>
  board.slice(0, point) + mark + board.slice(point + 1)

/** The game after a move known to be allowed. */
const moved = (game: Mill, move: MillMove): Mill => {
  const { turn, hands } = game
  if (move.kind === 'take')
    return {
      board: withMark(game.board, move.at, '.'),
      turn: otherSide(turn),
      hands,
      isTaking: false,
      quiet: 0,
    }
  const lifted = move.kind === 'step' ? withMark(game.board, move.from, '.') : game.board
  const board = withMark(lifted, move.to, MARK[turn])
  const isTaking = inMill(board, move.to)
  return {
    board,
    turn: isTaking ? turn : otherSide(turn),
    hands: move.kind === 'place' ? { ...hands, [turn]: hands[turn] - 1 } : hands,
    isTaking,
    // Men being laid out cannot drag a game on.
    quiet: move.kind === 'place' ? 0 : game.quiet + 1,
  }
}

const isSame = (one: MillMove, other: MillMove): boolean =>
  one.kind === 'take'
    ? other.kind === 'take' && one.at === other.at
    : one.kind === 'place'
      ? other.kind === 'place' && one.to === other.to
      : other.kind === 'step' && one.from === other.from && one.to === other.to

export const playMill = (game: Mill, move: MillMove): Mill | undefined => {
  if (millWinner(game)) return undefined
  const allowed = millMoves(game).find((each) => isSame(each, move))
  return allowed && moved(game, allowed)
}

/** Who has won, `draw`, or undefined while the game goes on. */
export const millWinner = (game: Mill): Winner | undefined => {
  const { board, hands, turn, isTaking, quiet } = game
  const us = menOn(board, 'us') + hands.us
  const them = menOn(board, 'them') + hands.them
  if (us < FLYING_MEN) return 'them'
  if (them < FLYING_MEN) return 'us'
  if (isTaking) return undefined
  if (quiet >= MILL_QUIET) return us === them ? 'draw' : us > them ? 'us' : 'them'
  return millMoves(game).length === 0 ? otherSide(turn) : undefined
}

const WON = 100_000

/** Men, mills one man short of closing, and room to move. */
const standing = (game: Mill, side: Side): number => {
  const { board, hands } = game
  const mark = MARK[side]
  let score = (menOn(board, side) + hands[side]) * 100
  for (const [a, b, c] of MILL_LINES) {
    const own = Number(board[a] === mark) + Number(board[b] === mark) + Number(board[c] === mark)
    const empty = Number(board[a] === '.') + Number(board[b] === '.') + Number(board[c] === '.')
    if (own === 3) score += 14
    else if (own === 2 && empty === 1) score += 12
  }
  for (let point = 0; point < MILL_POINTS; point++)
    if (board[point] === mark)
      for (const next of MILL_NEIGHBOURS[point] ?? []) if (board[next] === '.') score += 2
  return score
}

const search = (game: Mill, depth: number, floor: number, ceiling: number): number => {
  const winner = millWinner(game)
  if (winner) return winner === 'draw' ? 0 : winner === game.turn ? WON + depth : -WON - depth
  if (depth <= 0 && !game.isTaking)
    return standing(game, game.turn) - standing(game, otherSide(game.turn))
  let best = -Infinity
  for (const move of millMoves(game)) {
    best = Math.max(best, scoreOf(game, move, depth, Math.max(floor, best), ceiling))
    if (best >= ceiling) break
  }
  return best
}

const scoreOf = (
  game: Mill,
  move: MillMove,
  depth: number,
  floor: number,
  ceiling: number,
): number => {
  const next = moved(game, move)
  return next.turn === game.turn
    ? search(next, depth, floor, ceiling)
    : -search(next, depth - 1, -ceiling, -floor)
}

/** The move of a player who looks `depth` moves ahead, or a careless one every `slip` times. */
export const chooseMill = (
  game: Mill,
  { depth, slip }: { depth: number; slip: number },
  random: Rng,
): MillMove | undefined => {
  const moves = millMoves(game)
  const isCareless = random() < slip
  const pick = random()
  if (isCareless || moves.length === 1) return moves[Math.floor(pick * moves.length)]
  const scored = moves.map((move) => ({
    move,
    score: scoreOf(game, move, depth, -Infinity, Infinity),
  }))
  const best = Math.max(...scored.map(({ score }) => score))
  const equals = scored.filter(({ score }) => score === best)
  return equals[Math.floor(pick * equals.length)]?.move
}
