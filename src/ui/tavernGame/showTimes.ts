import type { AimGameId } from '../../data/aimGames.ts'
import { FLIGHT } from '../../data/bikkelen.ts'
import { runShot, type AimGame } from '../../engine/games/aimGame.ts'
import type { Sevens } from '../../engine/games/sevens.ts'
import type { Trictrac } from '../../engine/games/trictrac.ts'
import type { Karuta } from '../../engine/games/karuta.ts'
import type { Patolli } from '../../engine/games/patolli.ts'
import type { Pachisi } from '../../engine/games/pachisi.ts'
import type { Sowing } from '../../engine/games/sowing.ts'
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

/** A man goes from one point to another. */
export const STEP_MS = 420

/** The rival's hand takes hold of a man before moving him. */
export const REACH_MS = 260

/** A throw that cannot be played stays in sight long enough to be understood. */
const STUCK_MS = 1100

export const trictracShowMs = (last: Trictrac['last'], isCalm: boolean): number => {
  if (last?.move.kind === 'throw')
    return (isCalm ? 0 : ROLL_MS + 80) + (last.isStuck ? STUCK_MS : 0)
  if (last?.move.kind !== 'step' || isCalm) return 0
  return STEP_MS + (last.side === 'them' ? REACH_MS : 0) + (last.isHit ? 200 : 60)
}

/** One seed after another, faster when there are many. */
export const seedMs = (seeds: number): number => Math.min(190, 4200 / Math.max(1, seeds))

/** A seed drops from the hand; the last one takes this long after its turn has come. */
export const FALL_MS = 260

/** Seeds that are won go to the store. */
export const HARVEST_MS = 620

export const sowingShowMs = (last: Sowing['last'], isCalm: boolean): number =>
  !last || isCalm
    ? 0
    : last.seeds * seedMs(last.seeds) +
      FALL_MS +
      HARVEST_MS +
      (last.side === 'them' ? REACH_MS : 0) +
      80

/** A man walks his squares. */
export const WALK_MS = 760

export const pachisiShowMs = (last: Pachisi['last'], isCalm: boolean): number => {
  if (last?.move.kind === 'throw')
    return (isCalm ? 0 : ROLL_MS + 80) + (last.isStuck ? STUCK_MS : 0)
  if (last?.move.kind !== 'step' || isCalm) return 0
  return WALK_MS + (last.side === 'them' ? REACH_MS : 0) + (last.isHit ? STEP_MS : 60)
}

export const patolliShowMs = (last: Patolli['last'], isCalm: boolean): number => {
  if (last?.move.kind === 'throw')
    return (isCalm ? 0 : ROLL_MS + 80) + (last.events.length > 0 ? STUCK_MS : 0)
  if (last?.move.kind !== 'step' || isCalm) return 0
  return (
    WALK_MS +
    (last.side === 'them' ? REACH_MS : 0) +
    (last.events.includes('hit') ? STEP_MS : 60) +
    (last.events.some((event) => event === 'toll' || event === 'home') ? 500 : 0)
  )
}

/** A card goes from hand to table. */
export const CARD_MS = 380

/** Both cards of a trick lie in sight this long before the winner takes them. */
export const TRICK_MS = 1000

/** The winner draws the trick to himself. */
export const SWEEP_MS = 420

/** One card after another is dealt. */
export const DEAL_MS = 90

export const karutaShowMs = (table: Karuta, isCalm: boolean): number => {
  const { last } = table
  if (last?.move.kind === 'deal')
    return isCalm ? 0 : CARD_MS + DEAL_MS * (table.hands.us.length + table.hands.them.length + 1)
  if (last?.move.kind !== 'play') return 0
  return (isCalm ? 0 : CARD_MS) + (last.trick ? TRICK_MS + (isCalm ? 0 : SWEEP_MS) : 60)
}
