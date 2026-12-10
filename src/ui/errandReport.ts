import { PORT_STATE, type StateId } from '../data/states.ts'
import { profitXp } from '../engine/career.ts'
import type { Errand } from '../engine/errands.ts'
import { standingWith } from '../engine/reputation.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'

/** An errand this close to its last day is shown in brick. */
export const URGENT_DAYS = 5

/** «12 днів», or «останній день» when the errand must be done today. */
export const daysLeftText = (daysLeft: number): string =>
  daysLeft <= 0 ? 'останній день' : formatDays(daysLeft)

/** An errand that left the player's list: done in time, or given up when its day passed. */
export type SettledErrand = {
  errand: Errand
  outcome: 'done' | 'failed'
  /** Paid for it, or taken for lost crown goods (negative). */
  gold: number
}

/** How a country's standing moved while the errands were settled. */
export type StandingShift = { stateId: StateId; before: number; after: number }

/** What the pop-up tells the player once errands are done or failed. */
export type ErrandReport = {
  settled: SettledErrand[]
  standings: StandingShift[]
  /** Experience the rewards brought. */
  xp: number
}

/**
 * Errands present before a change and gone after it, told as done or failed.
 * The game gives errands up only once their last day is past, so one that
 * vanishes in time was done.
 */
export const errandReport = (before: GameState, after: GameState): ErrandReport | undefined => {
  const left = new Set((after.player.errands ?? []).map(({ id }) => id))
  const gone = (before.player.errands ?? []).filter(({ id }) => !left.has(id))
  if (gone.length === 0) return undefined
  let purse = before.player.gold
  const settled = gone.map((errand): SettledErrand => {
    if (errand.dueDay >= after.day) return { errand, outcome: 'done', gold: errand.reward }
    const owed = errand.kind === 'cargo' ? Math.min(purse, errand.value) : 0
    purse -= owed
    return { errand, outcome: 'failed', gold: -owed }
  })
  const states = [...new Set(gone.map(({ from }) => PORT_STATE[from]))]
  return {
    settled,
    standings: states.map((stateId) => ({
      stateId,
      before: standingWith(before.reputation, stateId),
      after: standingWith(after.reputation, stateId),
    })),
    xp: profitXp(settled.reduce((sum, { gold }) => sum + Math.max(0, gold), 0)),
  }
}
