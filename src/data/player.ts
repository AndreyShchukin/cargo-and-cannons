import { SHIP_TYPES, STARTING_SHIP_TYPE } from './ships.ts'

/** Ukrainian plural forms of the game's money, by Intl.PluralRules category. */
export const CURRENCY_FORMS = {
  one: 'дукат',
  few: 'дукати',
  many: 'дукатів',
  other: 'дуката',
  zero: 'дукатів',
  two: 'дукати',
} as const satisfies Record<Intl.LDMLPluralRule, string>

export const STARTING_GOLD = 1000

/** Cargo units the starting ship can carry, all goods counted alike. */
export const STARTING_HOLD_CAPACITY = SHIP_TYPES[STARTING_SHIP_TYPE].hold

/** Nautical miles the starting ship covers in one day at sea (a slow old barge). */
export const STARTING_SHIP_SPEED = SHIP_TYPES[STARTING_SHIP_TYPE].speed

/** How far the lookout sees from the masthead, in nautical miles; the fog lifts this far around the ship. */
export const SIGHT_RANGE = 120

/** Waters the player knows from the start, in nautical miles around the home port. */
export const HOME_WATERS_RANGE = 200
