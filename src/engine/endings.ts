import {
  DEALER_DAYS,
  DEALER_GOLD,
  ENDING_STANDING,
  PURSE,
  PURSE_DAYS,
  type EndingId,
} from '../data/endings.ts'
import { PORT_STATE, type StateId } from '../data/states.ts'
import { changeStanding, HOSTILE_BELOW, standingWith, type Reputation } from './reputation.ts'

/** The end the captain chose for the city, and what goes on after it. */
export type Ending = {
  kind: EndingId
  day: number
  /** Gold the city has put by for the captain since the last landing. */
  purse?: number
  /** The day Tome let the captain have his ship. */
  shipOn?: number
  /** What the pirates' dealer has spent since the day his purse was last full. */
  dealer?: { since: number; spent: number }
}

/** The city's day after the end: once in so many days it pays the captain. */
export const advanceEnding = (ending: Ending, day: number): Ending => {
  const pay = PURSE[ending.kind]
  const isPayday = day > ending.day && (day - ending.day) % PURSE_DAYS === 0
  return pay > 0 && isPayday ? { ...ending, purse: (ending.purse ?? 0) + pay } : ending
}

/** Gold the dealer still has this month. */
export const dealerGold = ({ dealer }: Ending, day: number): number =>
  dealer && day < dealer.since + DEALER_DAYS ? Math.max(0, DEALER_GOLD - dealer.spent) : DEALER_GOLD

export const withDealt = (ending: Ending, gold: number, day: number): Ending => {
  const { dealer } = ending
  const isSameMonth = dealer !== undefined && day < dealer.since + DEALER_DAYS
  return {
    ...ending,
    dealer: isSameMonth ? { ...dealer, spent: dealer.spent + gold } : { since: day, spent: gold },
  }
}

/**
 * What the countries think of the captain once they hear which flag was raised.
 * A flag alone makes no enemies: whoever was not one yet will not have the captain arrested for it.
 */
export const reputationAfter = (reputation: Reputation, kind: EndingId): Reputation => {
  const { all = 0, by = {} } = ENDING_STANDING[kind]
  const countries = new Set<StateId>(Object.values(PORT_STATE))
  return [...countries].reduce<Reputation>((sum, id) => {
    const now = standingWith(sum, id)
    const lowest = Math.min(now, HOSTILE_BELOW)
    const change = Math.max(all + (by[id] ?? 0), lowest - now)
    return change === 0 ? sum : changeStanding(sum, id, change)
  }, reputation)
}
