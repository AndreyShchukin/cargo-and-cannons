import {
  BONES,
  FIRST_REACH,
  FLIGHT,
  SWEEP_POINTS,
  TOSSES_EACH,
  type BallPace,
} from '../../data/bikkelen.ts'
import type { Rng } from '../rng.ts'
import { otherSide, type Side, type Winner } from './side.ts'

export type Bone = { x: number; z: number; /** Which of its four sides is up. */ face: number }

/** How a toss went: the bones taken in order, and whether the ball was caught after them. */
export type Grab = { taken: readonly number[]; isCaught: boolean }

export type Bikkelen = {
  turn: Side
  /** Tosses made so far, both sides together. */
  tosses: number
  points: Record<Side, number>
  bones: readonly Bone[]
  /** The ball is in the air. A game left like this counts the toss as lost. */
  aloft?: BallPace
  last?: Grab & { side: Side; bones: readonly Bone[]; points: number; times: readonly number[] }
}

const APART = 0.75

/** Bones thrown on the table, none on top of another. */
const scatter = (random: Rng): Bone[] => {
  const bones: Bone[] = []
  for (let tries = 0; bones.length < BONES; tries++) {
    const x = Math.round((random() * 2 - 1) * 190) / 100
    const z = Math.round((random() * 2 - 1) * 150) / 100
    // The gap asked for shrinks slowly, so the throw always ends.
    const apart = APART * (1 - Math.min(0.5, tries / 400))
    if (bones.some((bone) => Math.hypot(bone.x - x, bone.z - z) < apart)) continue
    bones.push({ x, z, face: Math.floor(random() * 4) })
  }
  return bones
}

export const createBikkelen = (first: Side, random: Rng): Bikkelen => ({
  turn: first,
  tosses: 0,
  points: { us: 0, them: 0 },
  bones: scatter(random),
})

/** The fewest bones that count in the toss to come. */
export const leastBones = ({ tosses }: Bikkelen): number =>
  Math.min(TOSSES_EACH, Math.floor(tosses / 2) + 1)

export const bikkelenWinner = ({ tosses, points }: Bikkelen): Winner | undefined => {
  if (tosses < 2 * TOSSES_EACH) return undefined
  return points.us > points.them ? 'us' : points.us < points.them ? 'them' : 'draw'
}

export const grabPoints = (least: number, { taken, isCaught }: Grab): number =>
  !isCaught || taken.length < least ? 0 : taken.length + (taken.length === BONES ? SWEEP_POINTS : 0)

export const tossBall = (game: Bikkelen, pace: BallPace): Bikkelen | undefined =>
  game.aloft || bikkelenWinner(game) ? undefined : { ...game, aloft: pace }

const isPossible = ({ taken }: Grab): boolean =>
  new Set(taken).size === taken.length &&
  taken.every((bone) => Number.isInteger(bone) && bone >= 0 && bone < BONES)

/** The ball is down again: counts what was taken and throws the bones for the other side. */
export const endToss = (
  game: Bikkelen,
  grab: Grab,
  random: Rng,
  times: readonly number[] = [],
): Bikkelen | undefined => {
  if (!game.aloft || !isPossible(grab)) return undefined
  const { turn: side } = game
  const points = grabPoints(leastBones(game), grab)
  return {
    turn: otherSide(side),
    tosses: game.tosses + 1,
    points: { ...game.points, [side]: game.points[side] + points },
    bones: scatter(random),
    last: { ...grab, side, bones: game.bones, points, times },
  }
}

type Fingers = { perBone: number; spread: number; nerve: number; mood: number }

/** A sailor's toss: he plans as many bones as he dares, and his fingers are as quick as they are. */
export const reachOf = (
  game: Bikkelen,
  { perBone, spread, nerve, mood }: Fingers,
  random: Rng,
): Grab & { times: number[] } => {
  const margin = nerve + (random() * 2 - 1) * mood
  const inTime = Math.floor((FLIGHT.usual - margin - FIRST_REACH) / perBone)
  const plan = Math.max(leastBones(game), Math.min(BONES, inTime))
  const taken: number[] = []
  const times: number[] = []
  let now = FIRST_REACH
  let from = { x: 0, z: 0 }
  while (taken.length < plan) {
    const near = game.bones
      .map((bone, index) => ({ index, bone, far: Math.hypot(bone.x - from.x, bone.z - from.z) }))
      .filter(({ index }) => !taken.includes(index))
      .sort((a, b) => a.far - b.far)[0]
    if (!near) break
    now += perBone + (random() + random() - 1) * 2 * spread
    if (now >= FLIGHT.usual) break
    taken.push(near.index)
    times.push(Math.round(now))
    from = near.bone
  }
  const caughtAt = now + perBone * 0.5
  const isCaught = taken.length === plan && caughtAt < FLIGHT.usual
  return { taken, isCaught, times }
}
