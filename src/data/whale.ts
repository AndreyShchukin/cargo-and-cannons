/** The island that is a whale: how rarely it is met, what lies on its back and when it wakes. */

/** Chance to sight it on a day in the open ocean once the seas have been quiet, and how it grows with each day more. */
export const WHALE_CHANCE = 0.015
export const WHALE_CHANCE_STEP = 0.0001

/** Hours of daylight ashore: at dusk everyone has to be back in the boats. */
export const HOURS_ASHORE = 8

/** Chance that it dives, by how far it has been stirred. */
export const DIVE_CHANCE = [0, 0.02, 0.04, 0.07, 0.11, 0.16, 0.23, 0.32, 0.44, 0.6, 0.8] as const

/**
 * What the party can do with an hour: the share of the whale's ambergris it brings,
 * how much it stirs the whale and what it adds to the danger of that hour.
 */
export const WHALE_DEEDS = {
  gather: { share: 0.13, stir: 1, risk: 0 },
  hew: { share: 0.25, stir: 2, risk: 0.06 },
  wait: { share: 0, stir: -2, risk: 0 },
} as const

export type WhaleDeed = keyof typeof WHALE_DEEDS

export const WHALE_DEED_IDS = Object.keys(WHALE_DEEDS) as WhaleDeed[]

/** Share of the ambergris lost when it dives with the party on its back, and sailors lost. */
export const DIVED_LOSS = 0.5
export const DIVED_DEAD = { min: 0, max: 2 } as const

/** Ducats a port of ordinary taste pays for a pound of ambergris, and how far tastes differ. */
export const AMBERGRIS_PRICE = 60
export const AMBERGRIS_TASTE = { min: 0.7, max: 1.4 } as const

/** Experience for ambergris brought away: most for the whole of it. */
export const WHALE_XP = 300
