/** The guest with business at the bar: how often he sits there and what his offers are worth. */

/** An offer stands this many days, then somebody else may take the seat. */
export const OFFER_DAYS = 3
/** Chance that a seat is taken for its three days. */
export const OFFER_CHANCE = 0.75

export const OFFER_KINDS = ['tip', 'wager', 'lot'] as const
export type OfferKind = (typeof OFFER_KINDS)[number]

/** Guests speak only of ports a captain would sail to now: at most this many days off. */
export const REACH_DAYS = 20

/** A word about a shortage before it starts, in ducats. */
export const TIP_PRICE = 60
/** How many days ahead the shortage lies. */
export const TIP_AHEAD = { min: 2, max: 15 } as const
/** Days of high prices a captain must still find there, sailing today. */
export const TIP_MARGIN_DAYS = 6

/** Ports nearer than this are no bet at all. */
export const WAGER_MIN_DAYS = 4
/** Days the captain is given above a voyage without a single delay. */
export const WAGER_SPARE_DAYS = 1
/** What is put down, by the captain's level: a famous name draws bigger purses. */
export const WAGER_STAKES = [
  { level: 30, stake: 500 },
  { level: 20, stake: 300 },
  { level: 10, stake: 200 },
  { level: 1, stake: 100 },
] as const
/** What a kept bet pays above the stake returned, as a share of the stake. */
export const WAGER_GAIN = 0.4

export const LOT_UNITS = { min: 5, max: 30 } as const
/** Worth of a lot at base prices for a beginner; every ten levels add as much again. */
export const LOT_WORTH = 500
/** A lot goes for this share of what the market would ask; its worth is capped, so selling it on the spot earns little. */
export const LOT_PRICE = 0.8
/** Chance that a lot has got wet, and the share of it that is still good. */
export const DAMP_CHANCE = 0.2
export const DAMP_KEEPS = 0.6
