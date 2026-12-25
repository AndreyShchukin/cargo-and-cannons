import type { GoodId } from './goods.ts'
import type { BoatChoice } from './village.ts'

/** How well the small town is hidden: a scale from 100, a legend, down to 0, a harbour all know. */

export const FULL_SECRECY = 100

/** The four levels, from the best hidden, each with the lowest mark that still belongs to it. */
export const SECRECY_ZONES = [
  { id: 'legend', from: 75 },
  { id: 'rumours', from: 50 },
  { id: 'sought', from: 25 },
  { id: 'known', from: 0 },
] as const

export type SecrecyZone = (typeof SECRECY_ZONES)[number]['id']

/** What the fishermen from the fog cost the secret, by what was done with them. */
export const BOAT_LOSS: Record<BoatChoice, number> = { stay: 0, silver: 5, oath: 10 }

/** Each group of settlers brought here told someone where they were going. */
export const SETTLERS_LOSS = 3

/** Each time a ship of the fleet unloads here, her crew has one more story for the taverns. */
export const FLEET_LOSS = 1

/** A foreign merchant in the harbour will tell others. */
export const MERCHANT_LOSS = 2

/**
 * A ship that meets the captain near the island guesses where the way leads: how near
 * to the island, how near to the captain, in miles. Word of it goes round once in so many days.
 */
export const SIGHTED_LOSS = 3
export const SIGHTED_NEAR = 150
export const SIGHTED_RANGE = 60
export const SIGHTED_PAUSE_DAYS = 10

/** A lit lighthouse is seen, a mark in so many days, but alone it never tells everything. */
export const LIGHT_LOSS_DAYS = 3
export const LIGHT_LOWEST = 40

/** The watch in the dark tower leads strangers astray: a mark back in so many days. */
export const WATCH_GAIN_DAYS = 10

/** The light brings the captain's ship in faster over the last miles. */
export const LIGHT_RANGE = 100
export const LIGHT_SPEED = 1.25

/** A false tale told in a tavern far away. */
export const RUMOUR_PRICE = 150
export const RUMOUR_GAIN = 3
export const RUMOUR_PAUSE_DAYS = 30

/** Days between foreign merchants, and how long one stays; none looks for a legend. */
export const MERCHANT_DAYS: Partial<Record<SecrecyZone, number>> = {
  rumours: 30,
  sought: 15,
  known: 7,
}
export const MERCHANT_STAY_DAYS = 5

/** People who find the way themselves, each so many days, once the harbour is talked about. */
export const NEWCOMERS: Partial<Record<SecrecyZone, number>> = { sought: 10, known: 20 }
export const NEWCOMERS_DAYS = 30

/** What a foreign merchant may bring: one good, for about so many ducats, a little over the usual price. */
export const MERCHANT_GOODS = [
  'spices',
  'silk',
  'porcelain',
  'ivory',
  'tobacco',
  'indigo',
  'coffee',
  'calico',
] as const satisfies readonly GoodId[]

export const MERCHANT_WORTH = 900
export const MERCHANT_PRICE_SHARE = 1.15

/** Changes older than this are forgotten. */
export const SECRECY_LOG_DAYS = 30
