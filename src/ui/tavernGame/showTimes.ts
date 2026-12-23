import type { AimGameId } from '../../data/aimGames.ts'
import { FLIGHT } from '../../data/bikkelen.ts'
import { runShot, type AimGame } from '../../engine/games/aimGame.ts'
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
