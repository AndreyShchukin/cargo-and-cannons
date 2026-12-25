import type { StateId } from '../data/states.ts'
import { AMENDS_PRICE_PER_POINT } from '../data/pardon.ts'

/** How each country's authorities think of the player, from −100 to +100; 0 when absent. */
export type Reputation = Partial<Record<StateId, number>>

export const REPUTATION_LIMIT = 100

/** From here up a country counts the player a friend: cheaper goods, richer errands. */
export const FRIENDLY_FROM = 25

/** Below this the authorities give the player no errands. */
export const HOSTILE_BELOW = -25

/** Share knocked off what a friend of the country pays in its ports. */
export const FRIEND_DISCOUNT = 0.03

/** Lost with a country for attacking one of its merchant ships. */
export const ATTACK_PENALTY = 15

export const standingWith = (reputation: Reputation, stateId: StateId): number =>
  reputation[stateId] ?? 0

/** Moves the standing with a country, kept within the limits. */
export const changeStanding = (
  reputation: Reputation,
  stateId: StateId,
  change: number,
): Reputation => {
  const next = Math.max(
    -REPUTATION_LIMIT,
    Math.min(REPUTATION_LIMIT, standingWith(reputation, stateId) + change),
  )
  return { ...reputation, [stateId]: next }
}

/** A good name fades by a mark everywhere; a bad one gets no worse. */
export const fadedGoodName = (reputation: Reputation): Reputation =>
  Object.fromEntries(
    Object.entries(reputation).map(([stateId, standing]) => [
      stateId,
      standing > 0 ? Math.max(0, standing - 1) : standing,
    ]),
  )

export const isFriendly = (reputation: Reputation, stateId: StateId): boolean =>
  standingWith(reputation, stateId) >= FRIENDLY_FROM

export const isHostile = (reputation: Reputation, stateId: StateId): boolean =>
  standingWith(reputation, stateId) < HOSTILE_BELOW

/** Standing gained since `before` grows by `factor`; losses stay as they were. */
export const boostGains = (before: Reputation, after: Reputation, factor: number): Reputation => {
  if (factor === 1) return after
  let next = after
  for (const stateId of Object.keys(after) as StateId[]) {
    const gain = standingWith(after, stateId) - standingWith(before, stateId)
    if (gain > 0) next = changeStanding(next, stateId, Math.round(gain * (factor - 1)))
  }
  return next
}

/** What the chancery asks to bring a bad standing back to neutral; 0 when it is not bad. */
export const amendsPrice = (reputation: Reputation, stateId: StateId): number =>
  Math.max(0, -standingWith(reputation, stateId)) * AMENDS_PRICE_PER_POINT

/** Standing brought back to neutral: bought amends never make a friend. */
export const madeAmends = (reputation: Reputation, stateId: StateId): Reputation =>
  standingWith(reputation, stateId) < 0 ? { ...reputation, [stateId]: 0 } : reputation
