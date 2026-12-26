import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { PORT_STATE, type StateId } from '../data/states.ts'
import { profitXp } from '../engine/career.ts'
import type { Errand } from '../engine/errands.ts'
import { isGone } from '../engine/fleet.ts'
import { standingWith } from '../engine/reputation.ts'
import { distanceBetween } from '../engine/travel.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'

/** The port closest to a point at sea, to tell the player where a pirate cruises. */
export const nearestPort = (at: GeoPoint): PortId =>
  PORT_IDS.reduce((best, each) =>
    distanceBetween(PORT_POSITIONS[each], at) < distanceBetween(PORT_POSITIONS[best], at)
      ? each
      : best,
  )

/** An errand this close to its last day is shown in brick. */
export const URGENT_DAYS = 5

/** «12 днів», or «останній день» when the errand must be done today. */
export const daysLeftText = (daysLeft: number): string =>
  daysLeft <= 0 ? 'останній день' : formatDays(daysLeft)

/**
 * An errand that left the player's list: done in time, given up when its day
 * passed, or called off because someone else sank the pirate it was for.
 */
export type SettledErrand = {
  errand: Errand
  outcome: 'done' | 'failed' | 'cancelled'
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
 * A hunt whose pirate went down in someone else's fight: she is gone from the
 * sea now, and the player was not the one fighting her.
 */
const isCalledOff = (errand: Errand, before: GameState, after: GameState): boolean => {
  if (errand.kind !== 'hunt' || before.encounter?.foe === errand.target) return false
  const pirate = after.fleet.find(({ id }) => id === errand.target)
  return pirate === undefined || isGone(pirate)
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
    if (isCalledOff(errand, before, after)) return { errand, outcome: 'cancelled', gold: 0 }
    if (errand.dueDay >= after.day) return { errand, outcome: 'done', gold: errand.reward }
    const owed = errand.kind === 'cargo' ? Math.min(purse, errand.value) : 0
    purse -= owed
    return { errand, outcome: 'failed', gold: -owed }
  })
  // A hunt called off moves no standing, so its country is told only if another errand moved it.
  const states = [
    ...new Set(
      settled.flatMap(({ errand, outcome }) =>
        outcome === 'cancelled' ? [] : [PORT_STATE[errand.from]],
      ),
    ),
  ]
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
