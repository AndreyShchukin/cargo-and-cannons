/** Wreckage drifting at sea: how often it turns up, where, for how long, and what it holds. */

/** Chance, on a day under way, that wreckage turns up within the lookout's sight. */
export const WRECK_CHANCE = 0.022

/** How far from the ship it turns up, in nautical miles: in sight, but off the course. */
export const WRECK_DISTANCE = { min: 40, max: 110 } as const

/** Days before what is left goes to the bottom. */
export const WRECK_DAYS = { min: 10, max: 20 } as const

/** The ship takes the wreckage aboard when she passes this close, in nautical miles. */
export const PICKUP_RANGE = 8

/** At most this many wrecks drift on the seas at once. */
export const MAX_WRECKS = 3

/** A wreck reached by sea may be at most this many times further than straight across. */
export const WRECK_DETOUR = 1.6

export type WreckSize = 'boat' | 'merchant'

/** Chance that the wreckage is a merchantman's rather than a boat's. */
export const MERCHANT_WRECK_CHANCE = 0.4

/** What the find is worth at the usual prices, in ducats, by the size of the ship lost. */
export const WRECK_VALUE = {
  boat: { min: 300, max: 700 },
  merchant: { min: 800, max: 1600 },
} as const satisfies Record<WreckSize, { min: number; max: number }>

/** Chance the find is a sea chest of ducats rather than barrels and bales of goods. */
export const WRECK_CHEST_CHANCE = 0.35

/** Chance of each of the extras, and how much of it. */
export const WRECK_CHARGES = { chance: 0.4, min: 5, max: 15 } as const
export const WRECK_MEDICINE = { chance: 0.25, min: 1, max: 2 } as const
/** Rations, ten to a barrel. */
export const WRECK_PROVISIONS = { chance: 0.35, min: 20, max: 60 } as const
