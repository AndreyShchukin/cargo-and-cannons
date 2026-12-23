import type { RivalSkill } from './tavernGames.ts'

/** Knucklebones thrown on the table for every toss of the ball. */
export const BONES = 6

/** Tosses each side has; in the first at least one bone must be taken, in the second two, and so on. */
export const TOSSES_EACH = 5

/** Extra points for sweeping up every bone. */
export const SWEEP_POINTS = 3

/** How long the ball is in the air, in milliseconds, and how long with the slow ball. */
export const FLIGHT = { usual: 2400, slow: 3400 } as const

export type BallPace = keyof typeof FLIGHT

/**
 * How quick each rival's fingers are, in milliseconds. `nerve` is how long before the
 * fall he wants to be done, and `mood` how much that changes from toss to toss.
 */
export const RIVAL_FINGERS = {
  boy: { perBone: 600, spread: 180, nerve: 100, mood: 450 },
  sailor: { perBone: 430, spread: 110, nerve: 60, mood: 350 },
  boatswain: { perBone: 360, spread: 90, nerve: 80, mood: 200 },
} as const satisfies Record<
  RivalSkill,
  { perBone: number; spread: number; nerve: number; mood: number }
>

/** Time before the first bone is touched. */
export const FIRST_REACH = 350
