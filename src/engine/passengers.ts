import { PORT_POSITIONS } from '../data/map.ts'
import { OPEN_PORT_IDS, PORT_IDS, type PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { PORT_MILES } from '../data/portMiles.ts'
import { findSeaPath } from './navigation.ts'
import { changeStanding, type Reputation } from './reputation.ts'
import { createRng } from './rng.ts'
import { freeHoldSpace, type Player } from './trade.ts'

/** Groups of travellers looking for a passage in a tavern on any day. */
export const PASSENGER_OFFERS = 3

/** Fewest and most people in one group; each takes one place in the hold. */
export const GROUP_SIZE = { min: 2, max: 10 } as const

/** Ducats a head per this many miles of sea between the two ports. */
export const FARE_PER_MILES = 30

/** Days the travellers allow beyond what a slow hoy needs. */
export const SPARE_DAYS = 5

/** Share of the fare lost for each day late, down to `LATE_FLOOR`. */
export const LATE_CUT_PER_DAY = 0.1

/** Even very late travellers pay this share of the fare. */
export const LATE_FLOOR = 0.3

/**
 * Standing gained with the destination's country for bringing a group in on
 * time: word spreads that the captain keeps his promises. A big group counts
 * a little more. Late arrivals earn the fare only.
 */
export const STANDING_PER_GROUP = 1
export const BIG_GROUP = 6
export const STANDING_BIG_GROUP = 2

/** A group of travellers with one destination, one fare and one deadline. */
export type Passage = {
  /** The port, day and table they were met at, so the same group never boards twice. */
  id: string
  to: PortId
  count: number
  /** The whole group's fare, paid on arrival in time. */
  fare: number
  /** The last day they arrive on time. */
  dueDay: number
}

/** A fare paid on arrival: by whom, how much, and how many days late. */
export type FarePaid = { passage: Passage; paid: number; daysLate: number; standing: number }

/** Standing a group earns with its port's country arriving `daysLate` days late. */
export const standingFor = (passage: Pick<Passage, 'count'>, daysLate = 0): number =>
  daysLate > 0 ? 0 : passage.count >= BIG_GROUP ? STANDING_BIG_GROUP : STANDING_PER_GROUP

export type PassageError = 'no-such-offer' | 'already-aboard' | 'not-enough-hold-space'

/**
 * Sea miles found so far between ports missing from the measured table.
 * Ports never move and a passage is as long either way, so each pair is
 * searched once: the search is slow.
 */
const milesBetween = new Map<string, number | undefined>()

/** Miles by sea between two ports, or undefined when no water joins them. */
export const seaMiles = (from: PortId, to: PortId): number | undefined => {
  const [a = from, b = to] = [from, to].sort()
  const key = `${a}>${b}`
  const measured = PORT_MILES[key]
  if (measured !== undefined) return measured
  if (!milesBetween.has(key))
    milesBetween.set(key, findSeaPath(PORT_POSITIONS[a], PORT_POSITIONS[b])?.distance)
  return milesBetween.get(key)
}

export type Neighbour = { portId: PortId; miles: number }

/** The open ports closest by sea, nearest first. */
export const nearestPorts = (from: PortId, count: number): Neighbour[] =>
  OPEN_PORT_IDS.filter((portId) => portId !== from)
    .flatMap((portId) => {
      const miles = seaMiles(from, portId)
      return miles === undefined ? [] : [{ portId, miles }]
    })
    .sort((a, b) => a.miles - b.miles)
    .slice(0, count)

const HOY_SPEED = SHIP_TYPES.hoy.speed

/**
 * Who wants a passage from this port today. Fixed for the day and port, so
 * reopening the tavern shows the same people; tomorrow brings others.
 */
export const passengersIn = (portId: PortId, day: number): Passage[] => {
  const random = createRng(day * 6151 + PORT_IDS.indexOf(portId) * 92_821 + 17)
  const others = OPEN_PORT_IDS.filter((each) => each !== portId)
    .map((each) => ({ each, key: random() }))
    .sort((a, b) => a.key - b.key)
    .slice(0, PASSENGER_OFFERS)
  return others.flatMap(({ each: to }, table) => {
    const miles = seaMiles(portId, to)
    if (miles === undefined) return []
    const count = GROUP_SIZE.min + Math.floor(random() * (GROUP_SIZE.max - GROUP_SIZE.min + 1))
    const perHead = Math.max(5, Math.round(miles / FARE_PER_MILES))
    return [
      {
        id: `${portId}-${day}-${table}`,
        to,
        count,
        fare: perHead * count,
        dueDay: day + Math.ceil(miles / HOY_SPEED) + SPARE_DAYS,
      },
    ]
  })
}

/** Takes a group aboard; they pay when the ship reaches their port. */
export const boardPassengers = (
  player: Player,
  offers: readonly Passage[],
  id: string,
): { ok: true; player: Player } | { ok: false; error: PassageError } => {
  const passage = offers.find((offer) => offer.id === id)
  if (!passage) return { ok: false, error: 'no-such-offer' }
  const aboard = player.passengers ?? []
  if (aboard.some((each) => each.id === id)) return { ok: false, error: 'already-aboard' }
  if (passage.count > freeHoldSpace(player)) return { ok: false, error: 'not-enough-hold-space' }
  return { ok: true, player: { ...player, passengers: [...aboard, passage] } }
}

/** What a group pays arriving on `day`: the full fare in time, less for each day late. */
export const fareOn = (passage: Passage, day: number): number => {
  const daysLate = Math.max(0, day - passage.dueDay)
  const share = Math.max(LATE_FLOOR, 1 - daysLate * LATE_CUT_PER_DAY)
  return Math.round(passage.fare * share)
}

/** Everyone bound for this port goes ashore and pays. */
export const landPassengers = (
  player: Player,
  portId: PortId,
  day: number,
): { player: Player; paid: FarePaid[] } => {
  const aboard = player.passengers ?? []
  const landing = aboard.filter((passage) => passage.to === portId)
  if (landing.length === 0) return { player, paid: [] }
  const paid = landing.map((passage) => {
    const daysLate = Math.max(0, day - passage.dueDay)
    return { passage, paid: fareOn(passage, day), daysLate, standing: standingFor(passage, daysLate) }
  })
  const gold = paid.reduce((sum, each) => sum + each.paid, player.gold)
  const passengers = aboard.filter((passage) => passage.to !== portId)
  return { player: { ...player, gold, passengers }, paid }
}

/** The good word landed travellers spread with their port's country. */
export const creditFares = (reputation: Reputation, paid: readonly FarePaid[]): Reputation =>
  paid.reduce(
    (standing, each) =>
      each.standing > 0
        ? changeStanding(standing, PORT_STATE[each.passage.to], each.standing)
        : standing,
    reputation,
  )
