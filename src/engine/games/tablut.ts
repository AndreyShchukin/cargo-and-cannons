import { TABLUT_QUIET } from '../../data/boardGames.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/**
 * Tablut: a king and eight defenders in the middle of a board of 9 × 9 squares,
 * sixteen besiegers round them. Squares are numbered row by row from the
 * rival's side. Everybody moves like a rook; two men take one between them.
 */
export const TABLUT_SIZE = 9
export const TABLUT_SQUARES = TABLUT_SIZE * TABLUT_SIZE
export const THRONE = 40

/** One letter a square: `k` the king, `d` his men, `a` besiegers, `.` empty. */
export type TablutMark = 'k' | 'd' | 'a'

export type TablutMove = { from: number; to: number }

export type Tablut = {
  board: string
  turn: Side
  /** The side that has the king. */
  king: Side
  /** Moves in a row without a capture, both sides' together. */
  quiet: number
}

const START = [
  '...aaa...',
  '....a....',
  '....d....',
  'a...d...a',
  'aaddkddaa',
  'a...d...a',
  '....d....',
  '....a....',
  '...aaa...',
].join('')

export const createTablut = (first: Side, king: Side): Tablut => ({
  board: START,
  turn: first,
  king,
  quiet: 0,
})

/** Where the besiegers camp at first. The king and his men neither enter nor cross these squares. */
export const isCamp = (square: number): boolean => START[square] === 'a'

const rowOf = (square: number): number => Math.floor(square / TABLUT_SIZE)
const colOf = (square: number): number => square % TABLUT_SIZE

const isEdge = (square: number): boolean =>
  rowOf(square) % (TABLUT_SIZE - 1) === 0 || colOf(square) % (TABLUT_SIZE - 1) === 0

/** Squares from each square to the edge, in the four directions; opposite ways are 0-1 and 2-3. */
const RAYS: readonly (readonly (readonly number[])[])[] = Array.from(
  { length: TABLUT_SQUARES },
  (_, square) =>
    (
      [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const
    ).map(([rows, cols]) => {
      const ray: number[] = []
      let row = rowOf(square) + rows
      let col = colOf(square) + cols
      while (row >= 0 && row < TABLUT_SIZE && col >= 0 && col < TABLUT_SIZE) {
        ray.push(row * TABLUT_SIZE + col)
        row += rows
        col += cols
      }
      return ray
    }),
)

/** The side a man fights for: true for the king and his men. */
const isRoyal = (mark: string | undefined): boolean => mark === 'k' || mark === 'd'

const isRoyalTurn = ({ turn, king }: Tablut): boolean => turn === king

export const tablutOwner = ({ board, king }: Tablut, square: number): Side | undefined => {
  const mark = board[square]
  return mark === '.' || mark === undefined ? undefined : isRoyal(mark) ? king : otherSide(king)
}

export const tablutCount = (board: string, mark: TablutMark): number => {
  let count = 0
  for (const each of board) if (each === mark) count++
  return count
}

type Cells = readonly string[]

/** Nobody enters or crosses the empty throne, nor do the king and his men the camps. */
const isShut = (cells: Cells, square: number, isRoyals: boolean): boolean =>
  cells[square] !== '.' || square === THRONE || (isRoyals && isCamp(square))

const reachOf = (cells: Cells, from: number): number[] => {
  const squares: number[] = []
  const isRoyals = isRoyal(cells[from])
  for (const ray of RAYS[from] ?? [])
    for (const square of ray) {
      if (isShut(cells, square, isRoyals)) break
      squares.push(square)
    }
  return squares
}

const movesOf = (cells: Cells, isRoyals: boolean): TablutMove[] => {
  const moves: TablutMove[] = []
  for (let from = 0; from < TABLUT_SQUARES; from++) {
    const mark = cells[from]
    if (mark === '.' || isRoyal(mark) !== isRoyals) continue
    for (const to of reachOf(cells, from)) moves.push({ from, to })
  }
  return moves
}

export const tablutMoves = (game: Tablut): TablutMove[] =>
  movesOf([...game.board], isRoyalTurn(game))

const isKingTaken = (cells: Cells, king: number, by: number): boolean => {
  const beside = (RAYS[king] ?? []).map(([next]) => next)
  // On the throne all four sides must be shut, next to it the three that are left.
  if (king === THRONE || beside.includes(THRONE))
    return beside.every(
      (square) => square === THRONE || (square !== undefined && cells[square] === 'a'),
    )
  const way = beside.indexOf(by)
  const across = beside[way ^ 1]
  return across !== undefined && cells[across] === 'a'
}

/** Moves a man in place and takes off whoever is caught; returns how many were. */
const carryOut = (cells: string[], { from, to }: TablutMove): number => {
  const mark = cells[from] ?? '.'
  const isRoyals = isRoyal(mark)
  cells[from] = '.'
  cells[to] = mark
  let taken = 0
  for (const ray of RAYS[to] ?? []) {
    const [next, beyond] = ray
    if (next === undefined) continue
    const foe = cells[next]
    if (foe === '.' || isRoyal(foe) === isRoyals) continue
    if (foe === 'k') {
      if (!isKingTaken(cells, next, to)) continue
    } else {
      if (beyond === undefined) continue
      const helper = cells[beyond]
      const isHeld =
        helper === '.' ? beyond === THRONE : helper !== undefined && isRoyal(helper) === isRoyals
      if (!isHeld) continue
    }
    cells[next] = '.'
    taken += 1
  }
  return taken
}

export const playTablut = (game: Tablut, move: TablutMove): Tablut | undefined => {
  if (tablutWinner(game)) return undefined
  if (!tablutMoves(game).some(({ from, to }) => from === move.from && to === move.to))
    return undefined
  const cells = [...game.board]
  const taken = carryOut(cells, move)
  return {
    ...game,
    board: cells.join(''),
    turn: otherSide(game.turn),
    quiet: taken > 0 ? 0 : game.quiet + 1,
  }
}

/** Who has won, `draw`, or undefined while the game goes on. */
export const tablutWinner = (game: Tablut): Winner | undefined => {
  const { board, king, quiet, turn } = game
  const at = board.indexOf('k')
  if (at < 0) return otherSide(king)
  if (isEdge(at)) return king
  if (tablutMoves(game).length === 0) return otherSide(turn)
  return quiet >= TABLUT_QUIET ? 'draw' : undefined
}

/** Ways the king has open to the edge: one is a check, two cannot both be shut. */
export const waysOut = (board: string): number => openWays([...board], board.indexOf('k'))

const openWays = (cells: Cells, king: number): number => {
  let ways = 0
  for (const ray of RAYS[king] ?? [])
    if (ray.length > 0 && ray.every((square) => !isShut(cells, square, true))) ways++
  return ways
}

const WON = 100_000

/** How good the position is for the king's side. */
const royalWorth = (cells: Cells, isRoyalsNext: boolean): number => {
  let royals = 0
  let besiegers = 0
  let king = -1
  for (let square = 0; square < TABLUT_SQUARES; square++) {
    const mark = cells[square]
    if (mark === 'a') besiegers += 1
    else if (mark === 'd') royals += 1
    else if (mark === 'k') king = square
  }
  if (king < 0) return -WON
  if (isEdge(king)) return WON
  const ways = openWays(cells, king)
  if (ways > 1 || (ways === 1 && isRoyalsNext)) return WON / 2
  let room = 0
  let guards = 0
  for (const ray of RAYS[king] ?? []) {
    for (const square of ray) {
      if (isShut(cells, square, true)) break
      room += 1
    }
    const [next] = ray
    if (next !== undefined && cells[next] === 'a') guards += 1
  }
  const away = Math.max(Math.abs(rowOf(king) - 4), Math.abs(colOf(king) - 4))
  // Two besiegers are worth a defender; room and distance bring the king nearer the edge.
  return royals * 100 - besiegers * 55 + room * 9 + away * 12 + ways * 70 - guards * 45
}

const search = (
  cells: Cells,
  isRoyals: boolean,
  depth: number,
  floor: number,
  ceiling: number,
): number => {
  const sign = isRoyals ? 1 : -1
  const now = royalWorth(cells, isRoyals) * sign
  if (depth <= 0 || Math.abs(now) >= WON / 2) return now + Math.sign(now) * depth
  let best = -Infinity
  for (const move of movesOf(cells, isRoyals)) {
    const next = [...cells]
    carryOut(next, move)
    best = Math.max(best, -search(next, !isRoyals, depth - 1, -ceiling, -Math.max(floor, best)))
    if (best >= ceiling) break
  }
  return best
}

/** The move of a player who looks `depth` moves ahead, or a careless one every `slip` times. */
export const chooseTablut = (
  game: Tablut,
  { depth, slip }: { depth: number; slip: number },
  random: Rng,
): TablutMove | undefined => {
  const cells = [...game.board]
  const isRoyals = isRoyalTurn(game)
  const moves = movesOf(cells, isRoyals)
  const isCareless = random() < slip
  const pick = random()
  if (isCareless) return moves[Math.floor(pick * moves.length)]
  let best = -Infinity
  let equals: TablutMove[] = []
  for (const move of moves) {
    const next = [...cells]
    carryOut(next, move)
    // The window is kept a hair open, so that equal moves are found equal.
    const score = -search(next, !isRoyals, depth - 1, -Infinity, -best + 1)
    if (score > best) {
      best = score
      equals = [move]
    } else if (score === best) equals.push(move)
  }
  return equals[Math.floor(pick * equals.length)]
}
