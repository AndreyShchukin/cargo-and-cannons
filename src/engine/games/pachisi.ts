import {
  COWRIE_WORTH,
  COWRIES,
  GRACE,
  PACHISI_GOAL,
  PACHISI_MEN,
} from '../../data/raceAndSowing.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/** Squares along one arm of the cross. */
export const ARM = 4
/** Squares of the way round the cross that both sides share. */
export const RING = 8 * ARM + 4
/** The end of the way: the middle of the cross, after the player's own column. */
export const HOME = RING + ARM - 1
/** A man in the middle who has not set out yet. */
export const WAITING = -1

/** Castles on the ring, counted from either player's first square: nobody is hit there. */
const CASTLES: readonly number[] = [1, 6, 8, 10, 15, 17, 19, 24, 26, 28, 33, 35]

export const isCastle = (step: number): boolean => CASTLES.includes(step)

/** Squares from the end of our arm to the end of the next one. */
const QUARTER = RING / 4

/** Where a square lies, in squares from the middle of the cross: x to the right, z towards the player. */
export const pachisiSquare = (side: Side, step: number): { x: number; z: number } => {
  const sign = side === 'us' ? 1 : -1
  if (step < 0 || step >= HOME) return { x: 0, z: 0 }
  if (step >= RING) return { x: 0, z: sign * (ARM + 1 - (step - RING + 1)) }
  const place = step % QUARTER
  let x = 1
  let z = ARM + 1 - place
  if (place === QUARTER - 1) [x, z] = [ARM + 1, 0]
  else if (place >= ARM) [x, z] = [2 + place - ARM, 1]
  for (let turn = 0; turn < Math.floor(step / QUARTER); turn++) [x, z] = [z, -x]
  return { x: sign * x, z: sign * z }
}

export type PachisiMove =
  | { kind: 'throw' }
  | { kind: 'step'; man: number }
  /** Leaves everybody where he stands. */
  | { kind: 'wait' }

export type Pachisi = {
  turn: Side
  /** How far each man has gone: WAITING, a square of his way, or HOME. */
  men: Record<Side, readonly number[]>
  /** Shells that fell mouth up in the last throw. */
  mouths?: number
  /** The throw still has to be played. */
  isThrown: boolean
  last?: { side: Side; move: PachisiMove; isHit?: boolean; isStuck?: boolean; isAgain?: boolean }
}

export const createPachisi = (first: Side): Pachisi => ({
  turn: first,
  men: {
    us: Array.from({ length: PACHISI_MEN }, () => WAITING),
    them: Array.from({ length: PACHISI_MEN }, () => WAITING),
  },
  isThrown: false,
})

/** What the shells on the table are worth. */
export const worthOfThrow = ({ mouths }: Pachisi): number => COWRIE_WORTH[mouths ?? 2] ?? 0

const isGrace = (worth: number): boolean => GRACE.some((each) => each === worth)

/** The same square of the ring as the rival counts it. */
const asSeenByFoe = (step: number): number => (step + RING / 2) % RING

const isOnRing = (step: number): boolean => step >= 0 && step < RING

/** The rival's men on this square of a side's way. */
const foesAt = (men: Pachisi['men'], side: Side, step: number): number[] => {
  if (!isOnRing(step)) return []
  const theirs = asSeenByFoe(step)
  return men[otherSide(side)].flatMap((each, man) => (each === theirs ? [man] : []))
}

/** Where a man would come to, or undefined if he may not go there. */
const landing = (
  men: Pachisi['men'],
  side: Side,
  man: number,
  worth: number,
): number | undefined => {
  const from = men[side][man]
  if (from === undefined || from === HOME) return undefined
  const to = Math.min(HOME, from + worth)
  return isCastle(to) && foesAt(men, side, to).length > 0 ? undefined : to
}

export type PachisiStep = { man: number; from: number; to: number }

/** The men who can play this throw. */
export const pachisiSteps = (game: Pachisi): PachisiStep[] => {
  if (!game.isThrown) return []
  const worth = worthOfThrow(game)
  return game.men[game.turn].flatMap((from, man) => {
    const to = landing(game.men, game.turn, man, worth)
    return to === undefined ? [] : [{ man, from, to }]
  })
}

export const homeOf = (game: Pachisi, side: Side): number =>
  game.men[side].filter((step) => step === HOME).length

export const pachisiWinner = (game: Pachisi): Winner | undefined =>
  homeOf(game, 'us') >= PACHISI_GOAL
    ? 'us'
    : homeOf(game, 'them') >= PACHISI_GOAL
      ? 'them'
      : undefined

const stepped = (men: Pachisi['men'], side: Side, { man, to }: PachisiStep) => {
  const foe = otherSide(side)
  const hit = isCastle(to) ? [] : foesAt(men, side, to)
  const next = {
    ...men,
    [side]: men[side].map((step, each) => (each === man ? to : step)),
    [foe]: men[foe].map((step, each) => (hit.includes(each) ? WAITING : step)),
  }
  return { men: next, isHit: hit.length > 0 }
}

export const playPachisi = (game: Pachisi, move: PachisiMove, random: Rng): Pachisi | undefined => {
  if (pachisiWinner(game)) return undefined
  const { turn, isThrown } = game
  const last = { side: turn, move }
  /** The throw is played: it is the other's turn, unless this one has won another throw. */
  const done = (men: Pachisi['men'], isHit: boolean): Pachisi => {
    const isAgain = isHit || isGrace(worthOfThrow(game))
    return {
      ...game,
      men,
      isThrown: false,
      turn: isAgain ? turn : otherSide(turn),
      last: { ...last, isHit, isAgain },
    }
  }
  if (move.kind === 'throw') {
    if (isThrown) return undefined
    let mouths = 0
    for (let i = 0; i < COWRIES; i++) if (random() < 0.5) mouths += 1
    const thrown: Pachisi = { ...game, mouths, isThrown: true, last }
    if (pachisiSteps(thrown).length > 0) return thrown
    const isAgain = isGrace(worthOfThrow(thrown))
    return {
      ...thrown,
      isThrown: false,
      turn: isAgain ? turn : otherSide(turn),
      last: { ...last, isStuck: true, isAgain },
    }
  }
  if (!isThrown) return undefined
  if (move.kind === 'wait') return done(game.men, false)
  const step = pachisiSteps(game).find(({ man }) => man === move.man)
  if (!step) return undefined
  const { men, isHit } = stepped(game.men, turn, step)
  return done(men, isHit)
}

const CHANCES = Array.from({ length: COWRIES + 1 }, (_, mouths) => {
  let ways = 1
  for (let i = 0; i < mouths; i++) ways = (ways * (COWRIES - i)) / (i + 1)
  return { worth: COWRIE_WORTH[mouths] ?? 0, chance: ways / 2 ** COWRIES }
})

/** How likely a man on this square is to be hit by the next throw. */
export const dangerAt = (men: Pachisi['men'], side: Side, step: number): number => {
  if (!isOnRing(step) || isCastle(step)) return 0
  const theirs = asSeenByFoe(step)
  const reach = new Set(
    men[otherSide(side)].flatMap((from) => (from < theirs ? [theirs - from] : [])),
  )
  return CHANCES.reduce((sum, { worth, chance }) => sum + (reach.has(worth) ? chance : 0), 0)
}

/** How a side stands, in squares: the men nearest home count for most. */
const standing = (men: Pachisi['men'], side: Side): number => {
  const runs = [...men[side]].sort((a, b) => b - a)
  return runs.reduce((sum, step, order) => {
    const weight = order < PACHISI_GOAL ? 1 : 0.35
    const risk = dangerAt(men, side, step) * (step + 1)
    const shelter = isCastle(step) ? 1.5 : 0
    return sum + weight * (step + 1 - risk + shelter + (step === HOME ? 6 : 0))
  }, 0)
}

/** A sailor's move. `slip`: how often he moves the first man that comes to hand. */
export const choosePachisi = (
  game: Pachisi,
  { slip }: { slip: number },
  random: Rng,
): PachisiMove => {
  if (!game.isThrown) return { kind: 'throw' }
  const { men, turn } = game
  const isCareless = random() < slip
  const pick = random()
  const steps = pachisiSteps(game)
  const worth = (after: Pachisi['men']) => standing(after, turn) - standing(after, otherSide(turn))
  const scored = steps.map((step) => ({
    move: { kind: 'step', man: step.man } as PachisiMove,
    worth: isCareless ? 0 : worth(stepped(men, turn, step).men),
  }))
  if (!isCareless) scored.push({ move: { kind: 'wait' }, worth: worth(men) })
  const best = Math.max(...scored.map((each) => each.worth))
  const equals = scored.filter((each) => each.worth === best)
  return equals[Math.floor(pick * equals.length)]?.move ?? { kind: 'wait' }
}
