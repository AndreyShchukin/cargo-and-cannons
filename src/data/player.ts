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
export const STARTING_HOLD_CAPACITY = 100

/** Nautical miles the starting ship covers in one day at sea (a slow old barge). */
export const STARTING_SHIP_SPEED = 170
