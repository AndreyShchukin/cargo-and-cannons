import { TRICTRAC_DOUBLINGS, TRICTRAC_MEN } from '../../data/boardGames.ts'
import { randomInt, type Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/**
 * A short game at the tables: seven men a side run round twenty-four points and
 * off the board. Points are numbered from the player's home: his men come down
 * from 23 to 0, the rival's climb the other way.
 */
export const TRICTRAC_POINTS = 24

/** Stands for the bar, where a man that was hit waits, in place of a point. */
export const BAR = 24

export type TrictracMove =
  | { kind: 'throw' }
  /** One man goes as far as one die says; from the bar or off the board as well. */
  | { kind: 'step'; from: number; die: number }
  /** Offers to play on for twice the stake instead of throwing at once. */
  | { kind: 'double' }
  | { kind: 'accept' }
  /** Refuses the doubled stake and with it the match. */
  | { kind: 'yield' }

export type Trictrac = {
  /** Who has to do something: throw, move, or answer a doubling. */
  turn: Side
  /** Men on each point: ours above zero, theirs below. */
  points: readonly number[]
  bar: Record<Side, number>
  off: Record<Side, number>
  dice?: readonly [number, number]
  /** Dice of this throw not yet played; a double is played four times. */
  left: readonly number[]
  /** The stake has been doubled so many times. */
  doublings: number
  /** Who may double next: the one who took the last doubling. Nobody named means either. */
  doubler?: Side
  /** A doubling waits for the answer of the side to play. */
  isAsked: boolean
  yielded?: Side
  /** What the last move was, to be shown; `isStuck` when a throw could not be played on. */
  last?: { side: Side; move: TrictracMove; to?: number; isHit?: boolean; isStuck?: boolean }
}

/** Men on their way: two far back, three in the middle, two at home. */
const START: readonly (readonly [number, number])[] = [
  [23, 2],
  [12, 3],
  [5, 2],
]

export const createTrictrac = (first: Side): Trictrac => {
  const points = Array.from({ length: TRICTRAC_POINTS }, () => 0)
  for (const [point, men] of START) {
    points[point] = men
    points[TRICTRAC_POINTS - 1 - point] = -men
  }
  return {
    turn: first,
    points,
    bar: { us: 0, them: 0 },
    off: { us: 0, them: 0 },
    left: [],
    doublings: 0,
    isAsked: false,
  }
}

const signOf = (side: Side): 1 | -1 => (side === 'us' ? 1 : -1)

/** Men of this side on a point. */
export const menAt = (points: readonly number[], point: number, side: Side): number =>
  Math.max(0, (points[point] ?? 0) * signOf(side))

/** How far a man here still has to run to leave the board. */
const pipsFrom = (side: Side, point: number): number =>
  point === BAR ? TRICTRAC_POINTS + 1 : side === 'us' ? point + 1 : TRICTRAC_POINTS - point

/** The point so many pips from the end of the way; undefined when that is off the board. */
const pointAfter = (side: Side, pips: number): number | undefined =>
  pips <= 0 ? undefined : side === 'us' ? pips - 1 : TRICTRAC_POINTS - pips

type Men = Pick<Trictrac, 'points' | 'bar' | 'off'>

type Step = { from: number; die: number; to: number | undefined }

/** Where one die may take the men of a side. */
const stepsWith = ({ points, bar }: Men, side: Side, die: number): Step[] => {
  const foe = otherSide(side)
  const stepOf = (from: number): Step | undefined => {
    const to = pointAfter(side, pipsFrom(side, from) - die)
    return to === undefined || menAt(points, to, foe) < 2 ? { from, die, to } : undefined
  }
  if (bar[side] > 0) {
    const entry = stepOf(BAR)
    return entry ? [entry] : []
  }
  let farthest = 0
  const own: number[] = []
  for (let point = 0; point < TRICTRAC_POINTS; point++)
    if (menAt(points, point, side) > 0) {
      own.push(point)
      farthest = Math.max(farthest, pipsFrom(side, point))
    }
  return own.flatMap((from) => {
    const step = stepOf(from)
    if (!step) return []
    // Men leave only when all are home, and a die too high takes off the farthest one alone.
    if (step.to === undefined && farthest > 6) return []
    if (step.to === undefined && pipsFrom(side, from) < die && pipsFrom(side, from) < farthest)
      return []
    return [step]
  })
}

const stepped = (men: Men, side: Side, { from, to }: Step): Men & { isHit: boolean } => {
  const foe = otherSide(side)
  const points = [...men.points]
  const bar = { ...men.bar }
  const off = { ...men.off }
  if (from === BAR) bar[side] -= 1
  else points[from] = (points[from] ?? 0) - signOf(side)
  const isHit = to !== undefined && menAt(men.points, to, foe) === 1
  if (to === undefined) off[side] += 1
  else {
    if (isHit) {
      points[to] = 0
      bar[foe] += 1
    }
    points[to] = (points[to] ?? 0) + signOf(side)
  }
  return { points, bar, off, isHit }
}

const without = (dice: readonly number[], die: number): number[] => {
  const index = dice.indexOf(die)
  return dice.filter((_, each) => each !== index)
}

/** How many of these dice can be played one after another. */
const longestRun = (men: Men, side: Side, dice: readonly number[]): number => {
  let longest = 0
  for (const die of new Set(dice))
    for (const step of stepsWith(men, side, die)) {
      longest = Math.max(
        longest,
        1 + longestRun(stepped(men, side, step), side, without(dice, die)),
      )
      if (longest === dice.length) return longest
    }
  return longest
}

/** Steps open to the side to play. As many dice must be played as can be, and the higher if only one. */
export const trictracSteps = (game: Trictrac): Step[] => {
  const { turn, left } = game
  if (left.length === 0 || game.isAsked) return []
  const steps = [...new Set(left)].flatMap((die) => stepsWith(game, turn, die))
  const isDouble = left.every((die) => die === left[0])
  if (left.length < 2 || isDouble) return steps
  const longest = longestRun(game, turn, left)
  if (longest === 1) {
    const highest = Math.max(...steps.map(({ die }) => die))
    return steps.filter(({ die }) => die === highest)
  }
  return steps.filter(
    (step) => 1 + longestRun(stepped(game, turn, step), turn, without(left, step.die)) === longest,
  )
}

export const trictracWinner = ({ off, yielded }: Trictrac): Winner | undefined =>
  yielded
    ? otherSide(yielded)
    : off.us === TRICTRAC_MEN
      ? 'us'
      : off.them === TRICTRAC_MEN
        ? 'them'
        : undefined

/** Whether the rules let the side to play double now; money is another matter. */
export const mayDouble = ({ turn, left, isAsked, doublings, doubler }: Trictrac): boolean =>
  left.length === 0 &&
  !isAsked &&
  doublings < TRICTRAC_DOUBLINGS &&
  (doubler === undefined || doubler === turn)

/** Hands the dice over when nothing more can be played with this throw. */
const settled = (game: Trictrac): Trictrac => {
  if (trictracWinner(game)) return { ...game, left: [] }
  if (game.left.length > 0 && trictracSteps(game).length > 0) return game
  const isStuck = game.left.length > 0
  return {
    ...game,
    turn: otherSide(game.turn),
    left: [],
    ...(game.last && isStuck && { last: { ...game.last, isStuck } }),
  }
}

export const playTrictrac = (
  game: Trictrac,
  move: TrictracMove,
  random: Rng,
): Trictrac | undefined => {
  if (trictracWinner(game)) return undefined
  const { turn, left, isAsked } = game
  const last = { side: turn, move }
  switch (move.kind) {
    case 'throw': {
      if (isAsked || left.length > 0) return undefined
      const dice = [randomInt(random, 1, 6), randomInt(random, 1, 6)] as const
      const [a, b] = dice
      return settled({ ...game, dice, left: a === b ? [a, a, a, a] : [a, b], last })
    }
    case 'step': {
      const step = trictracSteps(game).find(
        ({ from, die }) => from === move.from && die === move.die,
      )
      if (!step) return undefined
      const { isHit, ...men } = stepped(game, turn, step)
      return settled({
        ...game,
        ...men,
        left: without(left, step.die),
        last: { ...last, ...(step.to !== undefined && { to: step.to }), isHit },
      })
    }
    case 'double':
      return mayDouble(game) ? { ...game, isAsked: true, turn: otherSide(turn), last } : undefined
    case 'accept':
      return isAsked
        ? {
            ...game,
            isAsked: false,
            turn: otherSide(turn),
            doublings: game.doublings + 1,
            doubler: turn,
            last,
          }
        : undefined
    case 'yield':
      return isAsked ? { ...game, isAsked: false, yielded: turn, last } : undefined
  }
}

/** Pips a side still has to run. */
export const pipsOf = ({ points, bar }: Men, side: Side): number => {
  let pips = bar[side] * (TRICTRAC_POINTS + 1)
  for (let point = 0; point < TRICTRAC_POINTS; point++)
    pips += menAt(points, point, side) * pipsFrom(side, point)
  return pips
}

/** Chance that a throw shows this distance on a die or as the sum of both. */
const HIT_CHANCE = Array.from({ length: 13 }, (_, distance) => {
  let ways = 0
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++)
      if (a === distance || b === distance || a + b === distance) ways += 1
  return ways / 36
})

/** Pips a side may expect to lose by its lone men being hit in the next throw. */
const dangerTo = ({ points, bar }: Men, side: Side): number => {
  const foe = otherSide(side)
  let danger = 0
  for (let point = 0; point < TRICTRAC_POINTS; point++) {
    if (menAt(points, point, side) !== 1) continue
    let safe = 1
    const here = pipsFrom(foe, point)
    for (let distance = 1; distance <= 12 && here + distance <= TRICTRAC_POINTS + 1; distance++) {
      const from = pointAfter(foe, here + distance)
      const isThere =
        here + distance === TRICTRAC_POINTS + 1
          ? bar[foe] > 0
          : from !== undefined && menAt(points, from, foe) > 0
      if (isThere) safe *= 1 - (HIT_CHANCE[distance] ?? 0)
    }
    danger += (1 - safe) * (TRICTRAC_POINTS + 1 - pipsFrom(side, point) + 6)
  }
  return danger
}

/** How well a side stands once its move is done, in pips. */
const standing = (men: Men, side: Side): number => {
  const foe = otherSide(side)
  let held = 0
  // Points held at home keep a man that was hit waiting.
  for (let pips = 1; pips <= 6; pips++) {
    const point = pointAfter(side, pips)
    if (point !== undefined && menAt(men.points, point, side) > 1) held += 1
  }
  return (
    pipsOf(men, foe) -
    pipsOf(men, side) -
    dangerTo(men, side) +
    held * (1.5 + 3 * men.bar[foe]) +
    men.off[side] * 2
  )
}

const keyOf = ({ points, bar, off }: Men): string =>
  `${points.join()}|${bar.us},${bar.them}|${off.us},${off.them}`

/** The best a side can do with the dice left to it. */
const bestStanding = (
  men: Men,
  side: Side,
  dice: readonly number[],
  seen: Map<string, number>,
): number => {
  const key = `${dice.length}:${dice[0]}|${keyOf(men)}`
  const known = seen.get(key)
  if (known !== undefined) return known
  let best = -Infinity
  for (const die of new Set(dice))
    for (const step of stepsWith(men, side, die))
      best = Math.max(best, bestStanding(stepped(men, side, step), side, without(dice, die), seen))
  if (best === -Infinity) best = standing(men, side)
  seen.set(key, best)
  return best
}

/** The normal curve's share below `z`, near enough for a tavern. */
const shareBelow = (z: number): number => 1 / (1 + Math.exp(-1.7 * z))

/** How likely a side is to win from here, by the way each has yet to run. */
export const winChance = (game: Trictrac, side: Side): number => {
  const own = pipsOf(game, side)
  const other = pipsOf(game, otherSide(side))
  // Being about to throw is worth half a throw; when asked, the asker throws next.
  const next = game.isAsked ? otherSide(game.turn) : game.turn
  const lead = other - own + (next === side ? 4 : -4)
  const throws = Math.max(1, (own + other) / 16)
  return shareBelow(lead / (7 * Math.sqrt(throws)))
}

/** Offers and refusals: he doubles when he is well ahead and gives up when far behind. */
const DOUBLE_FROM = 0.72
const ACCEPT_FROM = 0.25

/** A sailor's move. `canRaise`: both purses can bear a doubled stake. */
export const chooseTrictrac = (
  game: Trictrac,
  { slip, doubt }: { slip: number; doubt: number },
  random: Rng,
  canRaise: boolean,
): TrictracMove => {
  const { turn, left, isAsked } = game
  if (left.length === 0) {
    const chance = winChance(game, turn) + (2 * random() - 1) * doubt
    if (isAsked) return { kind: chance >= ACCEPT_FROM ? 'accept' : 'yield' }
    // Nobody would take a stake doubled at the very end, and it is dull to be asked.
    return canRaise && mayDouble(game) && chance >= DOUBLE_FROM && chance < 0.95
      ? { kind: 'double' }
      : { kind: 'throw' }
  }
  const steps = trictracSteps(game)
  const isCareless = random() < slip
  const pick = random()
  const seen = new Map<string, number>()
  const scored = steps.map((step) => ({
    step,
    worth: isCareless
      ? 0
      : bestStanding(stepped(game, turn, step), turn, without(left, step.die), seen),
  }))
  const best = Math.max(...scored.map(({ worth }) => worth))
  const equals = scored.filter(({ worth }) => worth === best)
  const { step } = equals[Math.floor(pick * equals.length)] ?? {}
  return step ? { kind: 'step', from: step.from, die: step.die } : { kind: 'throw' }
}
