import type { AimGameId } from '../../data/aimGames.ts'
import { FLIGHT } from '../../data/bikkelen.ts'
import { runShot, type AimGame } from '../../engine/games/aimGame.ts'
import type { Sevens } from '../../engine/games/sevens.ts'
import type { Zara } from '../../engine/games/zara.ts'
import type { Bikkelen } from '../../engine/games/bikkelen.ts'

/**
 * How long the picture takes to show a move. Kept apart from the 3D code, so
 * the screen can wait for the picture without loading it.
 */
export const FRAMES_PER_MS = 60 / 1000

/** The rival takes his coin or ball to its place before pushing it. */
export const CARRY_MS = 620

/** New bones tumble on to the table. */
export const SCATTER_MS = 520

/** A moment to see how a toss ended before the bones are thrown again. */
export const AFTER_TOSS_MS = 650

export const shotShowMs = (id: AimGameId, last: AimGame['last'], isCalm: boolean): number => {
  if (!last || isCalm) return 0
  const { frames } = runShot(id, last, last.side, last.shot, true)
  return frames.length / FRAMES_PER_MS + (last.side === 'them' ? CARRY_MS : 0)
}

export const tossShowMs = (last: Bikkelen['last'], isCalm: boolean): number =>
  last ? (last.side === 'them' ? FLIGHT.usual : 0) + AFTER_TOSS_MS + (isCalm ? 0 : SCATTER_MS) : 0

/** Fists shake this long before the fingers fly out. */
export const SHAKE_MS = 950

/** Fingers stay out long enough to be counted. */
export const morraShowMs = (isCalm: boolean): number => (isCalm ? 900 : SHAKE_MS + 1500)

/** Dice tumble out of the hand and lie still. */
export const ROLL_MS = 900

/** Counters cross from hand to room or back. */
export const COUNTERS_MS = 520

export const zaraShowMs = (last: Zara['last'], isCalm: boolean): number =>
  !last || last.move.kind === 'bank' ? 0 : (isCalm ? 0 : ROLL_MS) + (last.isMissed ? 900 : 100)

export const sevensShowMs = (last: Sevens['last'], isCalm: boolean): number => {
  if (!last || isCalm || last.move.kind === 'pass') return 0
  const isRolled = last.move.kind === 'throw' || last.move.kind === 'nudge'
  return (isRolled ? ROLL_MS + 80 : 0) + (last.room === undefined ? 0 : COUNTERS_MS + 80)
}
