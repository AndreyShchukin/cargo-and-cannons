/**
 * What a captain detained by a crown's squadron goes through: his ship and
 * all aboard confiscated, most of his purse taken as a fine, a month in the
 * harbour gaol, and then the only ship anyone will sell him, an old hoy.
 */

/** Days in gaol. */
export const PRISON_DAYS = 30

/** Share of the gold on hand the crown takes; money in the bank stays where it is. */
export const ARREST_GOLD_SHARE = 0.8

/** Standing with the crown once the sentence is served: no friend, but no longer wanted. */
export const STANDING_AFTER_PRISON = -20

/** Ducats for the old hoy offered at the gaol gate; a captain with less pays what he has. */
export const OLD_HOY_PRICE = 100

/** Share of a sound hull the old hoy still has. */
export const OLD_HOY_HULL = 0.6

/** Days of biscuit left in the old hoy's hold. */
export const OLD_HOY_FOOD_DAYS = 7
