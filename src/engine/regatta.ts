import type { GeoPoint } from '../data/map.ts'
import type { RngState } from './rng.ts'

/**
 * The regatta's shared calendar. In the game proper one stream of chance runs
 * through everything, so two captains who do different things soon live in
 * different worlds. In a race the day's prices and weather hang on the week,
 * the day and the place alone: whoever sails there that day meets the same.
 */

const DAY_MS = 86_400_000
/** 1 January 1970 was a Thursday: three days on from a Monday. */
const DAYS_FROM_MONDAY = 3

/** The number of the week a moment falls in; weeks run from Monday to Sunday, by UTC. */
export const weekOf = (ms: number): number =>
  Math.floor((Math.floor(ms / DAY_MS) + DAYS_FROM_MONDAY) / 7)

/** The moment the week is over and the next one begins. */
export const weekEnd = (week: number): number => ((week + 1) * 7 - DAYS_FROM_MONDAY) * DAY_MS

/** Whole days left in the week, today included: 7 on Monday, 1 on Sunday. */
export const daysLeftInWeek = (ms: number): number => Math.ceil((weekEnd(weekOf(ms)) - ms) / DAY_MS)

/** One number out of several, each of which changes it. */
const mix = (...parts: readonly number[]): RngState =>
  parts.reduce((seed, part) => Math.imul(seed ^ (part | 0), 0x01000193) >>> 0, 0x811c9dc5)

/** The seed of everything a week decides at its start. */
export const weekSeed = (week: number): RngState => mix(11, week)

/** The seed of the day's prices in every port. */
export const marketSeed = (week: number, day: number): RngState => mix(23, week, day)

/** Degrees across one patch of sea that shares its weather. */
const WEATHER_PATCH = 8

/** The seed of the day's weather in this part of the sea. */
export const weatherSeed = (week: number, day: number, at: GeoPoint): RngState =>
  mix(37, week, day, Math.floor(at.lat / WEATHER_PATCH), Math.floor(at.lon / WEATHER_PATCH))
