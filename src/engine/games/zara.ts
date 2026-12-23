import { ZARA_RETHROWS, ZARA_TURNS, ZARA_WORTH } from '../../data/chanceGames.ts'
import { randomInt, type Rng } from '../rng.ts'
import { leaderAfter, otherSide, type Side, type Winner } from './side.ts'

export type Dice = readonly [number, number, number]

export type ZaraMove =
  /** Call a number and throw all three dice. */
  | { kind: 'call'; sum: number }
  /** Leave the dice marked and throw the others again. */
  | { kind: 'rethrow'; keep: readonly boolean[] }
  /** Take the points of this turn and pass the dice. */
  | { kind: 'bank' }

export type Zara = {
  turn: Side
  /** Turns finished, both sides together. */
  turns: number
  points: Record<Side, number>
  /** Points won in this turn and not yet taken. */
  pot: number
  /** The number called and not yet thrown. */
  called?: number
  rethrows: number
  dice?: Dice
  /** What the last move was, to be shown. */
  last?: { side: Side; move: ZaraMove; called?: number; isMissed?: boolean; points?: number }
}

export const createZara = (first: Side): Zara => ({
  turn: first,
  turns: 0,
  points: { us: 0, them: 0 },
  pot: 0,
  rethrows: 0,
})

export const sumOf = (dice: Dice): number => dice[0] + dice[1] + dice[2]

export const worthOf = (sum: number): number => ZARA_WORTH[sum] ?? 0

export const zaraWinner = ({ turns, points }: Zara): Winner | undefined =>
  leaderAfter(turns, ZARA_TURNS, points)

const roll = (random: Rng): number => randomInt(random, 1, 6)

const passed = (game: Zara, points: number): Zara => {
  const { turn, turns } = game
  return {
    turn: otherSide(turn),
    turns: turns + 1,
    points: { ...game.points, [turn]: game.points[turn] + points },
    pot: 0,
    rethrows: 0,
    ...(game.dice && { dice: game.dice }),
  }
}

/** What the dice on the table mean for the number called. */
const judged = (game: Zara, move: ZaraMove, dice: Dice, called: number, rethrows: number): Zara => {
  const last = { side: game.turn, move, called }
  if (sumOf(dice) === called) {
    const { called: _met, ...rest } = game
    return { ...rest, dice, rethrows: 0, pot: game.pot + worthOf(called), last }
  }
  if (rethrows === 0) return { ...passed({ ...game, dice }, 0), last: { ...last, isMissed: true } }
  return { ...game, called, dice, rethrows, last }
}

export const playZara = (game: Zara, move: ZaraMove, random: Rng): Zara | undefined => {
  if (zaraWinner(game)) return undefined
  const { called, dice, rethrows, pot, turn } = game
  if (move.kind === 'call') {
    if (called !== undefined || worthOf(move.sum) === 0) return undefined
    const thrown: Dice = [roll(random), roll(random), roll(random)]
    return judged(game, move, thrown, move.sum, ZARA_RETHROWS)
  }
  if (move.kind === 'rethrow') {
    if (called === undefined || !dice || move.keep.length !== 3 || move.keep.every(Boolean))
      return undefined
    const [a, b, c] = dice
    const { keep } = move
    const thrown: Dice = [
      keep[0] ? a : roll(random),
      keep[1] ? b : roll(random),
      keep[2] ? c : roll(random),
    ]
    return judged(game, move, thrown, called, rethrows - 1)
  }
  if (called !== undefined || pot === 0) return undefined
  return { ...passed(game, pot), last: { side: turn, move, points: pot } }
}

const FACES = [1, 2, 3, 4, 5, 6] as const
const KEEPS: readonly (readonly [boolean, boolean, boolean])[] = [
  [false, false, false],
  [true, false, false],
  [false, true, false],
  [false, false, true],
  [true, true, false],
  [true, false, true],
  [false, true, true],
]

/** Chances already worked out: they never change. */
const chances = new Map<string, number>()

/** How likely these dice are to come to `sum` with so many throws left, played as well as can be. */
export const hitChance = (sum: number, dice: Dice, left: number): number => {
  if (sumOf(dice) === sum) return 1
  if (left === 0) return 0
  const [low, middle, high] = dice.toSorted((a, b) => a - b)
  const key = `${sum}:${low}${middle}${high}:${left}`
  const known = chances.get(key)
  if (known !== undefined) return known
  const chance = Math.max(...KEEPS.map((keep) => keepChance(sum, dice, keep, left)))
  chances.set(key, chance)
  return chance
}

const keepChance = (
  sum: number,
  dice: Dice,
  keep: readonly [boolean, boolean, boolean],
  left: number,
): number => {
  let total = 0
  let ways = 0
  for (const a of keep[0] ? [dice[0]] : FACES)
    for (const b of keep[1] ? [dice[1]] : FACES)
      for (const c of keep[2] ? [dice[2]] : FACES) {
        total += hitChance(sum, [a, b, c], left - 1)
        ways += 1
      }
  return total / ways
}

/** The dice worth leaving on the table. */
export const bestKeep = (sum: number, dice: Dice, left: number): readonly boolean[] =>
  KEEPS.reduce((best, keep) =>
    keepChance(sum, dice, keep, left) > keepChance(sum, dice, best, left) ? keep : best,
  )

/** How likely a number is to come in a turn, before anything is thrown. */
export const callChance = (sum: number): number => {
  const known = chances.get(`${sum}`)
  if (known !== undefined) return known
  const chance = keepChance(sum, [1, 1, 1], [false, false, false], ZARA_RETHROWS + 1)
  chances.set(`${sum}`, chance)
  return chance
}

const CALLS = Object.keys(ZARA_WORTH).map(Number)

/** A sailor's move; the better he is, the more seldom he acts on a whim. */
export const chooseZara = (game: Zara, { slip }: { slip: number }, random: Rng): ZaraMove => {
  const { called, dice, rethrows, pot, points, turn, turns } = game
  const isWhim = random() < slip
  if (called !== undefined && dice) {
    const whim = KEEPS[Math.floor(random() * KEEPS.length)] ?? KEEPS[0]
    return { kind: 'rethrow', keep: isWhim && whim ? whim : bestKeep(called, dice, rethrows) }
  }
  // On a whim he calls what dice most often show.
  const any = roll(random) + roll(random) + roll(random)
  // Behind in his last turn he must win what is missing; otherwise he plays for the average.
  const isLast = turns >= 2 * ZARA_TURNS - 2
  const missing = points[otherSide(turn)] - points[turn] + 1 - pot
  const valueOf = (sum: number): number => {
    const isEnough = !isLast || worthOf(sum) >= missing
    return callChance(sum) * (pot + worthOf(sum)) * (isEnough ? 1 : 0.5)
  }
  const best = CALLS.reduce((top, sum) => (valueOf(sum) > valueOf(top) ? sum : top))
  if (pot > 0) {
    const isBold = isWhim ? random() < 0.5 : isLast && missing > 0 ? true : valueOf(best) > pot
    if (!isBold) return { kind: 'bank' }
  }
  return { kind: 'call', sum: isWhim ? any : best }
}
