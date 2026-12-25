import {
  AVOIDED_QUIET_DAYS,
  BROKEN_MAST_SPEED,
  KRAKEN_CHANCE,
  KRAKEN_CHANCE_STEP,
  KRAKEN_LEVEL,
  KRAKEN_WORTH,
  LAIR_MILES,
  NORWEGIAN_SEA,
  PULLED_OUT,
} from '../data/kraken.ts'
import type { GeoPoint } from '../data/map.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import type { KrakenEnd } from './kraken.ts'
import { isOpenOcean, milesToLand } from './openSea.ts'
import { createRng, randomInt } from './rng.ts'
import type { OwnedShip } from './shipyard.ts'
import { distanceBetween } from './travel.ts'
import { isWonderDue, treasureRange, type Wonders } from './treasure.ts'

/** Meeting the Kraken on a voyage: the dark water a day before, the fight, and what came of it. */

/** What the fight came to, for the captain to read before sailing on. */
export type KrakenResult = {
  end: KrakenEnd
  /** Ducats from the ships it had swallowed. */
  gold: number
  /** Sailors lost for good, and those pulled out of the water. */
  drowned: number
  pulledOut: number
  /** Units of cargo it took. */
  cargoLost: number
}

export type KrakenMeeting = {
  seed: number
  /** Where the ship would be a day after the water darkened: there it waits. */
  lair: GeoPoint
} & (
  | {
      stage: 'omen'
      /** The captain has read the signs and holds the course. */
      held?: true
    }
  | { stage: 'fight' }
  | { stage: 'over'; result: KrakenResult }
)

/** The open ocean, and the Norwegian Sea away from its shores. */
export const isKrakenWater = (at: GeoPoint): boolean => {
  const { south, north, west, east, offShore } = NORWEGIAN_SEA
  if (isOpenOcean(at)) return true
  const isNorwegian = at.lat >= south && at.lat <= north && at.lon >= west && at.lon <= east
  return isNorwegian && milesToLand(at) >= offShore
}

export type Prey = { at: GeoPoint; level: number; cannons: number }

/** The day's chance that the water darkens under this ship. */
export const omenChance = (wonders: Wonders, { at, level, cannons }: Prey): number =>
  isWonderDue(wonders) && level >= KRAKEN_LEVEL && cannons > 0 && isKrakenWater(at)
    ? KRAKEN_CHANCE + (wonders.seaDays - QUIET_SEA_DAYS) * KRAKEN_CHANCE_STEP
    : 0

/** A day in its waters: perhaps the signs that it waits at `lair`, where the ship will be tomorrow. */
export const watchForKraken = (
  wonders: Wonders,
  prey: Prey & { lair: GeoPoint; seed: number },
): Wonders =>
  createRng(prey.seed + 31)() < omenChance(wonders, prey)
    ? { ...wonders, kraken: { stage: 'omen', seed: prey.seed, lair: prey.lair } }
    : wonders

/** Turned away in time: nothing is lost, and the sea keeps quiet for a while. */
export const withoutKraken = (wonders: Wonders): Wonders => {
  const { kraken: _gone, ...rest } = wonders
  return { ...rest, seaDays: QUIET_SEA_DAYS - AVOIDED_QUIET_DAYS }
}

/** The day after the signs: the ship has come to where it waits, or passed it by. */
export const reachLair = (wonders: Wonders, at: GeoPoint | undefined): Wonders => {
  const { kraken } = wonders
  if (kraken?.stage !== 'omen') return wonders
  return at && distanceBetween(at, kraken.lair) <= LAIR_MILES
    ? { ...wonders, kraken: { stage: 'fight', seed: kraken.seed, lair: kraken.lair } }
    : withoutKraken(wonders)
}

/** What lies in the belly of a beast slain by a captain of this level. */
export const krakenGold = (seed: number, level: number): number => {
  const { min, max } = treasureRange(level)
  return Math.round(KRAKEN_WORTH * randomInt(createRng(seed + 53), min, max))
}

/** Of the men who went over the side in the fight, those who are brought back aboard. */
export const pulledOutOf = (lost: number): number => Math.floor(lost * PULLED_OUT)

/** Share of her speed the ship makes: less with a mast gone. */
export const mastFactor = (ship: OwnedShip): number => (ship.brokenMast ? BROKEN_MAST_SPEED : 1)
