import type { ShipTypeId } from './ships.ts'

/** Days a race lasts: long enough for four or five voyages, short enough for one sitting. */
export const RACE_DAYS = 60

/** Races a captain may start in one week; the best of them counts. */
export const RACE_TRIES = 3

/** Days the week's shortage lasts, from the start of the race. */
export const NEWS_DAYS = 20

/** Days' sail from the start to the town of the week's news: neither next door nor out of reach. */
export const NEWS_REACH = { min: 3, max: 14 } as const

/** The ships the weeks go through, each with a purse that about fills her hold. */
export const RACE_SHIPS: readonly { type: ShipTypeId; gold: number }[] = [
  { type: 'hoy', gold: 1000 },
  { type: 'caravel', gold: 1500 },
  { type: 'flyboat', gold: 2000 },
]
