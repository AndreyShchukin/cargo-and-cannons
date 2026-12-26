import type { GeoPoint } from './map.ts'
import type { PortId } from './ports.ts'
import type { SecrecyZone } from './secrecy.ts'

/** Don Enrique Saldana, the king's cartographer: a polite man with a map that grows clearer. */

/** How wide a circle he still searches after each trace, in miles; the last one is as near as he gets. */
export const SEARCH_RINGS = [600, 450, 300, 200, 120] as const

export const TRACES_IN_ALL = SEARCH_RINGS.length

/** Days between traces, by how much the island is talked about. */
export const TRACE_DAYS: Record<SecrecyZone, number> = {
  legend: 90,
  rumours: 60,
  sought: 40,
  known: 25,
}

/** So much wood bought at once is remembered in the port. */
export const NOTICED_WOOD = 60

/** From these traces on: he asks in taverns, waits in one, his brig watches the sea, a merchant works for him. */
export const ASKING_TRACE = 2
export const MEETING_TRACE = 3
export const BRIG_TRACE = 3
export const SPY_TRACE = 4

/** Where he waits at a table. */
export const MEETING_PORT: PortId = 'seville'

/** Ports where his men listen, when a trace has no port of its own. */
export const LISTENING_PORTS = [
  'lisbon',
  'seville',
  'madeira',
  'angra',
] as const satisfies readonly PortId[]

export const FALSE_TRAIL_IDS = ['azores', 'capeVerde', 'bermuda'] as const

export type FalseTrailId = (typeof FALSE_TRAIL_IDS)[number]

export type FalseTrail = {
  at: GeoPoint
  /** How long he looks for the island there. */
  days: number
  /** What it costs to make him believe it. */
  price: number
}

export const FALSE_TRAILS: Record<FalseTrailId, FalseTrail> = {
  azores: { at: { lat: 38.7, lon: -28.5 }, days: 40, price: 300 },
  capeVerde: { at: { lat: 16, lon: -24 }, days: 60, price: 600 },
  bermuda: { at: { lat: 32.3, lon: -64.7 }, days: 90, price: 1000 },
}

/** What the captain can tell him at the table. */
export const SALDANA_ANSWERS = ['true', 'false', 'none'] as const

export type SaldanaAnswer = (typeof SALDANA_ANSWERS)[number]

/** Spain's gratitude for the true course, and its anger once the false one is found out. */
export const TRUE_COURSE_STANDING = 10
export const FALSE_COURSE_STANDING = -10
export const FALSE_COURSE_DAYS = 60

/** Without a deal Beatris works out the sixth page by herself, in so many days. */
export const PAGE_PUZZLE_DAYS = 90

/** His brig circles the island at this distance, once round in so many days, and sees so far. */
export const BRIG_DISTANCE = 90
export const BRIG_ROUND_DAYS = 12
export const BRIG_SIGHT = 60

/** What his merchant tells him costs the secret this much, unless sent away. */
export const SPY_LOSS = 3
