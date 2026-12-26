import { ISLAND_POSITION } from '../data/island.ts'
import type { GeoPoint } from '../data/map.ts'
import type { PortId } from '../data/ports.ts'
import {
  BRIG_DISTANCE,
  BRIG_ROUND_DAYS,
  BRIG_TRACE,
  FALSE_COURSE_DAYS,
  FALSE_TRAILS,
  LISTENING_PORTS,
  MEETING_TRACE,
  PAGE_PUZZLE_DAYS,
  SEARCH_RINGS,
  SPY_LOSS,
  SPY_TRACE,
  TRACE_DAYS,
  TRACES_IN_ALL,
  type FalseTrailId,
  type SaldanaAnswer,
} from '../data/saldana.ts'
import { createRng } from './rng.ts'
import { merchantsOf, withChange, zoneOf, type Secrecy, type SecrecyReason } from './secrecy.ts'

/** What put a pin into don Enrique's map; each comes from something that really happened. */
export const TRACE_KINDS = [
  'wood',
  'fleet',
  'settlers',
  'merchant',
  'sighted',
  'light',
  'brig',
  'course',
] as const

export type TraceKind = (typeof TRACE_KINDS)[number]

/** Something his men heard, and the port they heard it in. */
export type Trace = { day: number; kind: TraceKind; portId: PortId }

export type Saldana = {
  /** The pins in his map, oldest first. */
  traces: readonly Trace[]
  /** The day he began to look for the next trace. */
  since: number
  /** The last thing the captain did in a port that people there remember. */
  clue?: Trace
  /** Where he has sailed to look for the island, and until when; `course` is the lie told at the table. */
  away?: { to: FalseTrailId | 'course'; until: number }
  /** False trails already sent him; he believes each only once. */
  spent: readonly FalseTrailId[]
  /** What was said at the table; for good. */
  deal?: { answer: SaldanaAnswer; day: number }
  /** How many of his letters the captain has read; one comes with each trace. */
  lettersRead: number
  /** The day the merchant who serves him came to the island. */
  spyOn?: number
}

export const createSaldana = (day: number): Saldana => ({
  traces: [],
  since: day,
  spent: [],
  lettersRead: 0,
})

/** Something was done in a port that its people will tell of. */
export const withClue = (saldana: Saldana, clue: Trace): Saldana => ({ ...saldana, clue })

/** What the secret's own log gives away; the rest of its reasons leave a clue in a port instead. */
const TOLD_BY_LOG: Partial<Record<SecrecyReason, TraceKind>> = {
  merchant: 'merchant',
  sighted: 'sighted',
  light: 'light',
  brig: 'brig',
}

const listeningPort = (day: number): PortId => {
  const random = createRng(day * 7919 + 1601)
  return LISTENING_PORTS[Math.floor(random() * LISTENING_PORTS.length)] ?? 'lisbon'
}

/** The freshest thing he could have heard since the last trace, rather of a new kind than the same again. */
const heardOf = ({ traces, clue }: Saldana, { log }: Secrecy): Trace | undefined => {
  const last = traces.at(-1)
  const told = log.flatMap(({ day, reason }): Trace[] => {
    const kind = TOLD_BY_LOG[reason]
    return kind ? [{ day, kind, portId: listeningPort(day) }] : []
  })
  const fresh = [...told, ...(clue ? [clue] : [])]
    .filter(({ day }) => !last || day > last.day)
    .sort((a, b) => b.day - a.day)
  return fresh.find(({ kind }) => kind !== last?.kind) ?? fresh[0]
}

export const isMapDone = ({ traces }: Saldana): boolean => traces.length >= TRACES_IN_ALL

/** Miles across the circle he still searches; undefined while the map is empty. */
export const ringOf = ({ traces }: Saldana): number | undefined =>
  SEARCH_RINGS[Math.min(traces.length, TRACES_IN_ALL) - 1]

/** Days until he may find the next trace; undefined while he is away or once the map is done. */
export const daysToTrace = (saldana: Saldana, secrecy: Secrecy, day: number): number | undefined =>
  saldana.away || isMapDone(saldana)
    ? undefined
    : Math.max(0, saldana.since + TRACE_DAYS[zoneOf(secrecy)] - day)

const withTrace = (saldana: Saldana, trace: Trace, day: number): Saldana => {
  const { clue: _heard, ...rest } = saldana
  return { ...rest, traces: [...saldana.traces, { ...trace, day }], since: day }
}

/** A day of his search. Without anything to go on he waits: no trace is ever made up. */
export const advanceSaldana = (saldana: Saldana, secrecy: Secrecy, day: number): Saldana => {
  const { away } = saldana
  if (away && day < away.until) return saldana
  if (away) {
    const { away: _back, ...home } = saldana
    return home
  }
  if (daysToTrace(saldana, secrecy, day) !== 0) return saldana
  const heard = heardOf(saldana, secrecy)
  return heard ? withTrace(saldana, heard, day) : saldana
}

/** He sets sail: the search stands still until he is back. */
const sentAway = (
  saldana: Saldana,
  to: FalseTrailId | 'course',
  day: number,
  days: number,
): Saldana => ({
  ...saldana,
  since: saldana.since + days,
  away: { to, until: day + days },
})

export const canSendAstray = (saldana: Saldana, trail: FalseTrailId): boolean =>
  saldana.traces.length > 0 &&
  !isMapDone(saldana) &&
  !saldana.away &&
  !saldana.spent.includes(trail)

export const sendAstray = (saldana: Saldana, trail: FalseTrailId, day: number): Saldana => ({
  ...sentAway(saldana, trail, day, FALSE_TRAILS[trail].days),
  spent: [...saldana.spent, trail],
})

/** He sits in the tavern and waits for the captain. */
export const isWaitingAtTable = ({ traces, deal, away }: Saldana): boolean =>
  traces.length >= MEETING_TRACE && !deal && !away

/** What the captain said at the table, and what he did about it. */
export const withAnswer = (saldana: Saldana, answer: SaldanaAnswer, day: number): Saldana => {
  const dealt = { ...saldana, deal: { answer, day } }
  if (answer === 'false') return sentAway(dealt, 'course', day, FALSE_COURSE_DAYS)
  if (answer === 'none' || isMapDone(dealt)) return dealt
  return withTrace(dealt, { day, kind: 'course', portId: 'madeira' }, day)
}

/** Whether today he finds out that the course told him leads nowhere. */
export const isLieFoundOut = (before: Saldana, after: Saldana): boolean =>
  before.away?.to === 'course' && !after.away

/** Days until the sixth page can be read; 0 once it can, undefined before anything was decided. */
export const daysToPage = ({ deal }: Saldana, day: number): number | undefined => {
  if (!deal) return undefined
  return deal.answer === 'none' ? Math.max(0, deal.day + PAGE_PUZZLE_DAYS - day) : 0
}

/** Where his brig is today; undefined while there is none near the island. */
export const brigAt = ({ traces, away }: Saldana, day: number): GeoPoint | undefined => {
  if (traces.length < BRIG_TRACE || away) return undefined
  const angle = (day / BRIG_ROUND_DAYS) * 2 * Math.PI
  const degrees = BRIG_DISTANCE / 60
  return {
    lat: ISLAND_POSITION.lat + degrees * Math.cos(angle),
    lon:
      ISLAND_POSITION.lon +
      (degrees * Math.sin(angle)) / Math.cos((ISLAND_POSITION.lat * Math.PI) / 180),
  }
}

/** From the fourth trace on, the next merchant to come serves him, once. */
export const withSpy = (saldana: Saldana, secrecy: Secrecy, day: number): Saldana =>
  saldana.spyOn === undefined &&
  saldana.traces.length >= SPY_TRACE &&
  merchantsOf(secrecy).some(({ merchant }) => merchant.cameOn === day)
    ? { ...saldana, spyOn: day }
    : saldana

const hasMerchantOf = (secrecy: Secrecy, cameOn: number): boolean =>
  merchantsOf(secrecy).some(({ merchant }) => merchant.cameOn === cameOn)

/** The spy who was let be sails off with all he measured. */
export const withSpyGone = (
  { spyOn }: Saldana,
  before: Secrecy,
  after: Secrecy,
  day: number,
): Secrecy =>
  spyOn !== undefined && hasMerchantOf(before, spyOn) && !hasMerchantOf(after, spyOn)
    ? withChange(after, { day, reason: 'spy', change: -SPY_LOSS })
    : after
