import type { Escort } from './fleet.ts'

/** Marten Kruk and his two ships: the pirates who find the small town. */

/** They come once the secret first falls below this mark, or so many days after the founding. */
export const KRUK_SECRECY = 75
export const KRUK_DAYS = 60

/** Peace for so much gold, dearer each time, and for so long. */
export const TRIBUTE_PRICE = 1500
export const TRIBUTE_STEP = 500
export const TRIBUTE_DAYS = 120

/** Kruk waits for an answer this long; silence after that is a refusal, and a raid is on its way. */
export const PARLEY_DAYS = 30

/** With pirates in the harbour a good name fades by a mark in so many days, in every country. */
export const HARBOUR_BLAME_DAYS = 30

/** What Kruk sells of his plunder: once in so many days, the first time after a few, under the usual price. */
export const PLUNDER_DAYS = 30
export const PLUNDER_FIRST_DAYS = 10
export const PLUNDER_PRICE_SHARE = 0.9

/** A raid is known of this long before it comes, and never follows another trouble sooner. */
export const RAID_WARNING_DAYS = 20
export const RAID_PAUSE_DAYS = 90

/** A raid takes this share of goods and grain, and the building stands still for so long. */
export const RAID_SHARE = 1 / 2
export const RAID_HALT_DAYS = 20

/** The xebec lies in wait near a talked-about island: how near, and how likely a day. */
export const PROWL_RANGE = 150
export const PROWL_CHANCE = 0.2
/** The watch in the dark tower signals where she is, so she catches the captain less often. */
export const PROWL_WATCHED_CHANCE = 0.1
/** Days until a beaten xebec is replaced. */
export const XEBEC_GONE_DAYS = 90

/** What Crooked Pieter owes, and wants paid. */
export const PIETER_BRANDY = 15

/**
 * The harbour is held only against a frigate that has lost this share of her hull or her
 * crew: sailing in circles until dusk saves the ship, not the town.
 */
export const HARBOUR_HELD_SHARE = 0.25

/** Experience for holding the harbour. */
export const DEFENCE_XP = 400

/** The xebec as she sails beside Kruk's frigate. */
export const XEBEC_ESCORT: Escort = {
  name: 'шебека «Мокрий цвях»',
  type: 'xebec',
  cannons: 8,
  crew: 50,
  speed: 105,
}
