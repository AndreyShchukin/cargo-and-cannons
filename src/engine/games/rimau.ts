import {
  RIMAU_FEWEST,
  RIMAU_MEN,
  RIMAU_HUNGER,
  RIMAU_RING,
} from '../../data/tigersCardsAndBeans.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/**
 * Rimau: two tigers and a crowd of men on the alquerque board with a triangle,
 * the mountain, at each player's edge. Points 0-24 are the square, row by row
 * from the rival's side; 25-30 his mountain, 31-36 ours, each from the square outwards.
 */
export const RIMAU_POINTS = 37

/** Where a point lies, in steps from the middle of the board; rows grow towards the player. */
export const rimauPlace = (point: number): { col: number; row: number } => {
  if (point < 25) return { col: (point % 5) - 2, row: Math.floor(point / 5) - 2 }
  const isOurs = point >= 31
  const index = (point - 25) % 6
  const tier = index < 3 ? 1 : 2
  return { col: ((index % 3) - 1) * tier, row: (isOurs ? 1 : -1) * (2 + tier) }
}

/** Every straight line of the board, from end to end. */
export const RIMAU_LINES: readonly (readonly number[])[] = [
  ...[0, 5, 10, 15, 20].map((first) => [0, 1, 2, 3, 4].map((col) => first + col)),
  ...[0, 1, 3, 4].map((col) => [0, 5, 10, 15, 20].map((first) => first + col)),
  [29, 26, 2, 7, 12, 17, 22, 32, 35],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
  [28, 25, 2, 8, 14],
  [30, 27, 2, 6, 10],
  [10, 16, 22, 33, 36],
  [14, 18, 22, 31, 34],
  [25, 26, 27],
  [28, 29, 30],
  [31, 32, 33],
  [34, 35, 36],
]

/** From each point, the points met along each line that leaves it. */
const RAYS: readonly (readonly (readonly number[])[])[] = Array.from(
  { length: RIMAU_POINTS },
  (_, point) =>
    RIMAU_LINES.flatMap((line) => {
      const at = line.indexOf(point)
      return at < 0 ? [] : [line.slice(at + 1), line.slice(0, at).reverse()]
    }).filter((ray) => ray.length > 0),
)

export type RimauMove =
  /** The tigers' first move: any one man is taken off. */
  | { kind: 'take'; at: number }
  | { kind: 'place'; to: number }
  | { kind: 'step'; from: number; to: number }

export type Rimau = {
  /** One letter a point: `t` a tiger, `m` a man, `.` empty. */
  board: string
  turn: Side
  /** The side that has the tigers. */
  tigers: Side
  /** Men not laid out yet. */
  hand: number
  /** The tigers still have their first man to take. */
  isTaking: boolean
  /** Moves in a row without a man taken since the last one was laid out, both sides' together. */
  hungry: number
}

const START = Array.from({ length: RIMAU_POINTS }, (_, point) => {
  if (point === 2 || point === 22) return 't'
  return [6, 7, 8, 11, 13, 16, 17, 18].includes(point) ? 'm' : '.'
}).join('')

/** The tigers always begin. */
export const createRimau = (tigers: Side): Rimau => ({
  board: START,
  turn: tigers,
  tigers,
  hand: RIMAU_MEN - RIMAU_RING,
  isTaking: true,
  hungry: 0,
})

type Cells = readonly string[]

const pointsOf = (cells: Cells, mark: string): number[] =>
  cells.flatMap((each, point) => (each === mark ? [point] : []))

type Step = { from: number; to: number; taken: readonly number[] }

/** A tiger goes to the next point, or over an odd number of men in a row. */
const tigerSteps = (cells: Cells): Step[] =>
  pointsOf(cells, 't').flatMap((from) =>
    (RAYS[from] ?? []).flatMap((ray) => {
      const crowd = ray.findIndex((point) => cells[point] !== 'm')
      const to = ray[crowd]
      if (to === undefined || cells[to] !== '.') return []
      return crowd === 0 || crowd % 2 === 1 ? [{ from, to, taken: ray.slice(0, crowd) }] : []
    }),
  )

const manSteps = (cells: Cells): Step[] =>
  pointsOf(cells, 'm').flatMap((from) =>
    (RAYS[from] ?? []).flatMap(([to]) =>
      to !== undefined && cells[to] === '.' ? [{ from, to, taken: [] }] : [],
    ),
  )

const isTigerTurn = ({ turn, tigers }: Rimau): boolean => turn === tigers

export const rimauMoves = (game: Rimau): RimauMove[] => {
  const cells = [...game.board]
  if (game.isTaking) return pointsOf(cells, 'm').map((at) => ({ kind: 'take', at }))
  if (!isTigerTurn(game) && game.hand > 0)
    return pointsOf(cells, '.').map((to) => ({ kind: 'place', to }))
  const steps = isTigerTurn(game) ? tigerSteps(cells) : manSteps(cells)
  return steps.map(({ from, to }) => ({ kind: 'step', from, to }))
}

/** Men still in the game, on the board or in the hand. */
export const rimauMen = ({ board, hand }: Rimau): number => pointsOf([...board], 'm').length + hand

/** Men the tigers could take with their next move, wherever each of them stands. */
export const menInDanger = (board: string): number[] => [
  ...new Set(tigerSteps([...board]).flatMap(({ taken }) => taken)),
]

export const rimauWinner = (game: Rimau): Winner | undefined => {
  if (rimauMen(game) < RIMAU_FEWEST) return game.tigers
  if (rimauMoves(game).length === 0) return otherSide(game.turn)
  return game.hungry >= RIMAU_HUNGER ? otherSide(game.tigers) : undefined
}

export const playRimau = (game: Rimau, move: RimauMove): Rimau | undefined => {
  if (rimauWinner(game)) return undefined
  const cells = [...game.board]
  const next = { ...game, turn: otherSide(game.turn) }
  if (game.isTaking) {
    if (move.kind !== 'take' || cells[move.at] !== 'm') return undefined
    cells[move.at] = '.'
    return { ...next, board: cells.join(''), isTaking: false }
  }
  if (!isTigerTurn(game) && game.hand > 0) {
    if (move.kind !== 'place' || cells[move.to] !== '.') return undefined
    cells[move.to] = 'm'
    return { ...next, board: cells.join(''), hand: game.hand - 1 }
  }
  if (move.kind !== 'step') return undefined
  const steps = isTigerTurn(game) ? tigerSteps(cells) : manSteps(cells)
  const step = steps.find(({ from, to }) => from === move.from && to === move.to)
  if (!step) return undefined
  carryOut(cells, step)
  const isHungry = step.taken.length === 0 && game.hand === 0
  return { ...next, board: cells.join(''), hungry: isHungry ? game.hungry + 1 : 0 }
}

const carryOut = (cells: string[], { from, to, taken }: Step): void => {
  cells[to] = cells[from] ?? '.'
  cells[from] = '.'
  for (const point of taken) cells[point] = '.'
}

const WON = 100_000

/** How good a position is for the tigers. */
const tigerWorth = (cells: Cells, hand: number): number => {
  const men = pointsOf(cells, 'm').length + hand
  if (men < RIMAU_FEWEST) return WON
  const steps = tigerSteps(cells)
  let least = Infinity
  for (const tiger of pointsOf(cells, 't'))
    least = Math.min(least, steps.filter(({ from }) => from === tiger).length)
  // A tiger shut in is half the hunt; men left on their own point the way out.
  return -men * 100 + steps.length * 9 + Math.min(least, 3) * 14
}

/** What a player may do, as changes to the board. */
const changesOf = (cells: Cells, hand: number, isTigers: boolean): Step[] => {
  if (isTigers) return tigerSteps(cells)
  if (hand === 0) return manSteps(cells)
  return pointsOf(cells, '.').map((to) => ({ from: -1, to, taken: [] }))
}

const changed = (cells: Cells, step: Step): string[] => {
  const next = [...cells]
  if (step.from < 0) next[step.to] = 'm'
  else carryOut(next, step)
  return next
}

const search = (
  cells: Cells,
  hand: number,
  isTigers: boolean,
  depth: number,
  floor: number,
  ceiling: number,
): number => {
  const sign = isTigers ? 1 : -1
  const steps = changesOf(cells, hand, isTigers)
  if (steps.length === 0) return -WON - depth
  const now = tigerWorth(cells, hand) * sign
  if (depth <= 0 || Math.abs(now) >= WON) return now + Math.sign(now) * depth
  // Men taken first: the sooner a good answer is found, the less is left to look at.
  if (isTigers) steps.sort((a, b) => b.taken.length - a.taken.length)
  let best = -Infinity
  for (const step of steps) {
    const left = step.from < 0 ? hand - 1 : hand
    const score = -search(
      changed(cells, step),
      left,
      !isTigers,
      depth - 1,
      -ceiling,
      -Math.max(floor, best),
    )
    best = Math.max(best, score)
    if (best >= ceiling) break
  }
  return best
}

/** The move of a player who looks `depth` moves ahead, or a careless one every `slip` times. */
export const chooseRimau = (
  game: Rimau,
  { depth, slip }: { depth: number; slip: number },
  random: Rng,
): RimauMove | undefined => {
  const cells = [...game.board]
  const moves = rimauMoves(game)
  const isCareless = random() < slip
  const pick = random()
  // Which man goes first hardly matters.
  if (isCareless || game.isTaking) return moves[Math.floor(pick * moves.length)]
  const isTigers = isTigerTurn(game)
  let best = -Infinity
  let equals: Step[] = []
  for (const step of changesOf(cells, game.hand, isTigers)) {
    const left = step.from < 0 ? game.hand - 1 : game.hand
    // The window is kept a hair open, so that equal moves are found equal.
    const score = -search(changed(cells, step), left, !isTigers, depth - 1, -Infinity, -best + 1)
    if (score > best) {
      best = score
      equals = [step]
    } else if (score === best) equals.push(step)
  }
  const chosen = equals[Math.floor(pick * equals.length)]
  if (!chosen) return undefined
  const { from, to } = chosen
  return from < 0 ? { kind: 'place', to } : { kind: 'step', from, to }
}
