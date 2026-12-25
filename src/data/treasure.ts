/** Treasure maps: how rarely they turn up, where they lead, and what lies in the chest. */

/** Days under way after one adventure before the next may come. */
export const QUIET_SEA_DAYS = 120

/** Chance on a day under way of a bottle with a map, right after the quiet days, and how it grows with each day more. */
export const BOTTLE_CHANCE = 0.002
export const BOTTLE_CHANCE_STEP = 0.00003

/** Chance of a map in wreckage taken aboard, and in the cabin of a beaten pirate. */
export const WRECK_MAP_CHANCE = 0.12
export const PIRATE_MAP_CHANCE = 0.15

/** Chance an old pilot sits in a tavern on a day with a map to sell. */
export const PILOT_MAP_CHANCE = 0.12

/** The pilot asks this share of the least the chest may hold: for a map, and for a word on where to look. */
export const PILOT_MAP_PRICE = 0.12
export const PILOT_HINT_PRICE = 0.05

/** How far from the ship the chest is buried, straight across, and the longest way there by sea, in miles. */
export const TREASURE_DISTANCE = { min: 220, max: 800 } as const
export const TREASURE_VOYAGE = 1300

/** No chest lies closer to a harbour than this, in miles. */
export const PORT_CLEARANCE = 60

/** The coast must be drawn this well broken up around the spot: share of land within the scrap. */
export const SCRAP_LAND = { min: 0.25, max: 0.7 } as const

/**
 * How often land turns to water between neighbouring points of a 13×13 lattice laid on
 * the scrap: a straight shore gives 13 to 26, so only bays, capes and islands go past
 * `good`. Where no shore around is that broken, the best one past `least` will do.
 */
export const SCRAP_BROKEN = { good: 34, least: 18 } as const

/** The boats can land from this close, in miles. */
export const LANDING_RANGE = 30

/** The scrap of coast drawn on the map reaches this far either side of the cross, in miles. */
export const SCRAP_MILES = 130

/** What a chest holds in all, in ducats, from this captain's level up. */
export const TREASURE_VALUE = [
  { level: 1, min: 3000, max: 6000 },
  { level: 10, min: 8000, max: 14_000 },
  { level: 20, min: 18_000, max: 30_000 },
  { level: 30, min: 30_000, max: 45_000 },
] as const

/** Share of it that lies in each layer, one dug up a day. The second is goods, the last holds the relic too. */
export const LAYERS = [0.3, 0.3, 0.4] as const

/** A relic the captain has not found yet is this many times likelier to lie in a chest than a second one. */
export const NEW_RELIC_WEIGHT = 3

/** Goods worth burying. */
export const BURIED_GOODS = ['silver', 'cochineal', 'fineSpices', 'ivory', 'silk'] as const

/** Who goes ashore: a handful stays unseen, half the crew can hold its own. */
export const PARTIES = {
  few: { share: 0.2, ambush: [0.04, 0.12, 0.22], holds: 0.35 },
  many: { share: 0.5, ambush: [0.08, 0.2, 0.35], holds: 0.75 },
} as const

export type PartyId = keyof typeof PARTIES

/** Best odds of beating off an ambush, whatever the captain's skill. */
export const HOLDS_CAP = 0.95

/** Share of the find lost when the party is driven off, and sailors lost either way. */
export const AMBUSH_LOOT_LOSS = 0.5
export const AMBUSH_DEAD = { held: { min: 0, max: 1 }, beaten: { min: 1, max: 3 } } as const

/** Experience for raising a chest to the bottom. */
export const TREASURE_XP = 300
