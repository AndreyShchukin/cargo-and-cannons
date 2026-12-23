import {
  PATOLLI_BEANS,
  PATOLLI_MEN,
  PATOLLI_PURSE,
  PATOLLI_WORTH,
} from '../../data/tigersCardsAndBeans.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

/** Squares along one arm of the cross; each arm is two squares wide. */
export const PATOLLI_ARM = 4
/** From one middle square to the next: out along an arm and back. */
const QUARTER = 2 * PATOLLI_ARM + 1
/** Squares of the whole way round. */
export const PATOLLI_RING = 4 * QUARTER
/** A man who has gone all the way round and left the mat. */
export const PATOLLI_HOME = PATOLLI_RING
/** A man who has not come on to the mat yet. */
export const PATOLLI_WAITING = -1

/** The four middle squares, the only ones where a man can be hit. */
export const isMiddle = (step: number): boolean =>
  step >= 0 && step < PATOLLI_RING && step % QUARTER === 0

/** Two rounded squares at the end of each arm give another throw. */
export const isArmEnd = (step: number): boolean =>
  [PATOLLI_ARM, PATOLLI_ARM + 1].includes(step % QUARTER) && step < PATOLLI_RING

/** Marked squares before and after the ends: whoever stops there pays a bean. */
export const isToll = (step: number): boolean =>
  [PATOLLI_ARM - 1, PATOLLI_ARM + 2].includes(step % QUARTER) && step < PATOLLI_RING

/**
 * Where a square lies, in squares from the middle of the mat, before the cross
 * is turned to stand on two arms: x to the right, z towards the player.
 */
export const patolliSquare = (side: Side, step: number): { x: number; z: number } => {
  const place = step % QUARTER
  const isOut = place <= PATOLLI_ARM
  let x = isOut ? 0.5 : -0.5
  let z = isOut ? 0.5 + place : 0.5 + (QUARTER - place)
  for (let turn = 0; turn < Math.floor(step / QUARTER); turn++) [x, z] = [-z, x]
  return side === 'us' ? { x, z } : { x: -x, z: -z }
}

export type PatolliMove = { kind: 'throw' } | { kind: 'step'; man: number }

export type PatolliEvent =
  /** No mark showed: a bean for the god. */
  | 'offering'
  /** Nobody can move. */
  | 'stuck'
  | 'hit'
  | 'toll'
  | 'again'
  | 'home'

export type Patolli = {
  turn: Side
  /** How far each man has gone: waiting, a square of his way, or home. */
  men: Record<Side, readonly number[]>
  /** Cocoa beans in front of each player. */
  purse: Record<Side, number>
  /** Beans offered to Macuilxochitl; whoever brings all his men round first takes them. */
  offering: number
  /** Marks that show in the last throw. */
  marks?: number
  /** The throw still has to be played. */
  isThrown: boolean
  last?: { side: Side; move: PatolliMove; events: readonly PatolliEvent[] }
}

const waitingMen = (): number[] => Array.from({ length: PATOLLI_MEN }, () => PATOLLI_WAITING)

export const createPatolli = (first: Side): Patolli => ({
  turn: first,
  men: { us: waitingMen(), them: waitingMen() },
  purse: { us: PATOLLI_PURSE, them: PATOLLI_PURSE },
  offering: 0,
  isThrown: false,
})

export const patolliWorth = ({ marks }: Patolli): number => PATOLLI_WORTH[marks ?? 0] ?? 0

const isOnMat = (step: number): boolean => step >= 0 && step < PATOLLI_RING

/** The same square as the rival counts it. */
const asSeenByFoe = (step: number): number => (step + PATOLLI_RING / 2) % PATOLLI_RING

export type PatolliStep = { man: number; from: number; to: number; isHit: boolean }

const stepsFor = (men: Patolli['men'], side: Side, worth: number): PatolliStep[] =>
  men[side].flatMap((from, man) => {
    if (from === PATOLLI_HOME) return []
    const to = Math.min(PATOLLI_HOME, from + worth)
    if (to === PATOLLI_HOME) return [{ man, from, to, isHit: false }]
    if (men[side].includes(to)) return []
    const isHit = men[otherSide(side)].includes(asSeenByFoe(to))
    return isHit && !isMiddle(to) ? [] : [{ man, from, to, isHit }]
  })

/** The men who can play this throw. */
export const patolliSteps = (game: Patolli): PatolliStep[] =>
  game.isThrown ? stepsFor(game.men, game.turn, patolliWorth(game)) : []

export const patolliHome = (game: Patolli, side: Side): number =>
  game.men[side].filter((step) => step === PATOLLI_HOME).length

/** Who has won: a side out of beans has lost; once all of a side's men are round, the beans are counted. */
export const patolliWinner = (game: Patolli): Winner | undefined => {
  const { purse } = game
  if (purse.us <= 0) return 'them'
  if (purse.them <= 0) return 'us'
  const first = (['us', 'them'] as const).find((side) => patolliHome(game, side) === PATOLLI_MEN)
  if (!first) return undefined
  return purse[otherSide(first)] > purse[first] ? otherSide(first) : first
}

type Played = Pick<Patolli, 'men' | 'purse' | 'offering'> & { events: PatolliEvent[] }

/** One man's walk with all the beans that change hands over it. */
const walked = (game: Patolli, side: Side, { man, to, isHit }: PatolliStep): Played => {
  const foe = otherSide(side)
  const men = {
    ...game.men,
    [side]: game.men[side].map((step, each) => (each === man ? to : step)),
    [foe]: game.men[foe].map((step) =>
      isHit && step === asSeenByFoe(to) ? PATOLLI_WAITING : step,
    ),
  }
  const events: PatolliEvent[] = []
  const purse = { ...game.purse }
  let { offering } = game
  if (isHit) events.push('hit')
  if (to === PATOLLI_HOME) events.push('home')
  if (isHit || to === PATOLLI_HOME) {
    purse[side] += 1
    purse[foe] -= 1
  }
  if (isToll(to)) {
    events.push('toll')
    purse[side] -= 1
    purse[foe] += 1
  }
  if (isArmEnd(to)) events.push('again')
  if (men[side].every((step) => step === PATOLLI_HOME)) {
    purse[side] += offering
    offering = 0
  }
  return { men, purse, offering, events }
}

export const playPatolli = (game: Patolli, move: PatolliMove, random: Rng): Patolli | undefined => {
  if (patolliWinner(game)) return undefined
  const { turn, isThrown, purse } = game
  const foe = otherSide(turn)
  if (move.kind === 'throw') {
    if (isThrown) return undefined
    let marks = 0
    for (let i = 0; i < PATOLLI_BEANS; i++) if (random() < 0.5) marks += 1
    const thrown: Patolli = {
      ...game,
      marks,
      isThrown: true,
      last: { side: turn, move, events: [] },
    }
    if (marks === 0)
      return {
        ...thrown,
        isThrown: false,
        turn: foe,
        purse: { ...purse, [turn]: purse[turn] - 1 },
        offering: game.offering + 1,
        last: { side: turn, move, events: ['offering'] },
      }
    if (patolliSteps(thrown).length > 0) return thrown
    return {
      ...thrown,
      isThrown: false,
      turn: foe,
      last: { side: turn, move, events: ['stuck'] },
    }
  }
  const step = patolliSteps(game).find(({ man }) => man === move.man)
  if (!step) return undefined
  const { events, ...played } = walked(game, turn, step)
  return {
    ...game,
    ...played,
    isThrown: false,
    turn: events.includes('again') ? turn : foe,
    last: { side: turn, move, events },
  }
}

const CHANCES = PATOLLI_WORTH.map((worth, marks) => {
  let ways = 1
  for (let i = 0; i < marks; i++) ways = (ways * (PATOLLI_BEANS - i)) / (i + 1)
  return { worth, chance: ways / 2 ** PATOLLI_BEANS }
})

/** How likely a man on this square is to be hit by the next throw. */
export const patolliDanger = (men: Patolli['men'], side: Side, step: number): number => {
  if (!isMiddle(step)) return 0
  const theirs = asSeenByFoe(step)
  return CHANCES.reduce(
    (sum, { worth, chance }) =>
      sum +
      (worth > 0 && men[otherSide(side)].some((from) => from + worth === theirs) ? chance : 0),
    0,
  )
}

/** What a bean is worth beside a square of the way. */
const BEAN = 9

const standing = ({ men, purse }: Played, side: Side): number =>
  men[side].reduce(
    (sum, step) => sum + step - patolliDanger(men, side, step) * (step + 1 + 2 * BEAN),
    purse[side] * BEAN,
  )

/** How many ways of stopping where it costs a bean the next throw will leave this man. */
const tollAhead = (step: number): number =>
  isOnMat(step)
    ? CHANCES.reduce(
        (sum, { worth, chance }) => sum + (worth > 0 && isToll(step + worth) ? chance : 0),
        0,
      )
    : 0

/** A sailor's move. `slip`: how often he moves the first man that comes to hand. */
export const choosePatolli = (
  game: Patolli,
  { slip }: { slip: number },
  random: Rng,
): PatolliMove => {
  if (!game.isThrown) return { kind: 'throw' }
  const { turn } = game
  const isCareless = random() < slip
  const pick = random()
  const scored = patolliSteps(game).map((step) => {
    const after = walked(game, turn, step)
    const worth = isCareless
      ? 0
      : standing(after, turn) -
        standing(after, otherSide(turn)) +
        (after.events.includes('again') ? 6 : 0) -
        after.men[turn].reduce((sum, each) => sum + tollAhead(each), 0) * 2
    return { man: step.man, worth }
  })
  const best = Math.max(...scored.map(({ worth }) => worth))
  const equals = scored.filter(({ worth }) => worth === best)
  return { kind: 'step', man: equals[Math.floor(pick * equals.length)]?.man ?? 0 }
}
