/** Chances of something happening at sea on any one day, and what it does. */

/** A storm on a day in the open Atlantic, the Bay of Biscay, the North Sea or the Baltic. */
export const STORM_CHANCE_NORTH = 0.04;

/** A storm on a day anywhere else: the Mediterranean is kinder. */
export const STORM_CHANCE_SOUTH = 0.012;

/**
 * Out on the open ocean, this far from any land, a storm is likelier anywhere.
 * Far enough that no passage between the European ports reaches it
 * (Madeira lies at most ~280 miles off), so only true ocean crossings count.
 */
export const OPEN_OCEAN_MILES = 300;
export const STORM_CHANCE_OCEAN = 0.032;

/** A coastal ship (hoy, flyboat, xebec, galleass) meets storms this many times as often on the open ocean. */
export const COASTAL_SHIP_OCEAN_STORMS = 2.5;

/** Waters north of this latitude (and west of the Black Sea) count as stormy. */
export const STORMY_LATITUDE = 43.5;

/** Share of her hull a storm takes, at least and at most. */
export const STORM_HULL_DAMAGE = { min: 0.05, max: 0.15 } as const;

/** Share of a storm's damage to the hull a navigator spares her. */
export const NAVIGATOR_STORM_CUT = 0.5;

/** Chance a storm washes part of one good overboard, and how much of it. */
export const STORM_CARGO_CHANCE = 0.5;
export const STORM_CARGO_LOSS = { min: 0.1, max: 0.3 } as const;

/** Share of a day's run the ship makes the day after a storm, and the day after a fair wind. */
/** Chance a storm washes sailors overboard, and how many at most (never more than a tenth of the crew, rounded up). */
export const STORM_CREW_CHANCE = 0.4;
export const STORM_CREW_LOSS = { min: 1, max: 3 } as const;

/**
 * How a ship's build tells in a storm: a small ship (by hull when new) suffers more,
 * a great one less. Scales the hull lost, the goods washed out and the odds of losing hands.
 * Points of hull -> factor; between them it runs straight, beyond them it holds.
 */
export const STORM_STURDINESS = [
  { hull: 60, factor: 1.3 },
  { hull: 110, factor: 1 },
  { hull: 260, factor: 0.7 },
] as const;

/** A hull worn below this share of new takes a storm this much harder. */
export const STORM_WORN_HULL = 0.5;
export const STORM_WORN_DAMAGE = 1.5;

/** A hold fuller than this share is likelier to lose goods to the waves. */
export const STORM_FULL_HOLD = 0.9;
export const STORM_FULL_HOLD_CARGO_CHANCE = 0.7;

export const STORM_RUN = 0.5;
export const FAIR_WIND_RUN = 1.5;

export const FAIR_WIND_CHANCE = 0.05;

/** Sickness starts after this many days at sea, then grows by a step each day up to a cap. */
export const SICKNESS_AFTER_DAYS = 10;
export const SICKNESS_STEP = 0.01;
export const SICKNESS_MAX_CHANCE = 0.08;

/**
 * Scurvy: after this many days without touching land, sickness grows past
 * its usual cap by a step a day, up to an extra share. Only ocean passages
 * last that long.
 */
export const SCURVY_AFTER_DAYS = 60;
export const SCURVY_STEP = 0.005;
export const SCURVY_MAX_EXTRA = 0.1;

/** Share of the sailors who fall sick, at least and at most. */
export const SICKNESS_SHARE = { min: 0.1, max: 0.3 } as const;
