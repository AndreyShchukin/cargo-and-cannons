import { captainOf, freshCaptain, type NpcCaptain } from './npcCaptains.ts'
import {
  CRUISER_REST_DAYS,
  EMPTY_HOLD_CHANCE,
  FULL_HOLD_CHANCE,
  NPC_IDS,
  NPCS,
  PART_LOAD_MIN,
  REPLACEMENT_DAYS,
  TRADER_REST_DAYS,
  YEAR_DAYS,
  type NpcId,
  type NpcSpec,
  type ScheduledLeg,
  type Station,
} from '../data/fleet.ts'
import type { GoodId } from '../data/goods.ts'
import { OPEN_PORT_IDS, PORTS, type PortId } from '../data/ports.ts'
import type { RegionId } from '../data/regions.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { findSeaPath } from './navigation.ts'
import { randomInt, type Rng } from './rng.ts'
import { isAtSea, isOnGrid, seaGrid, worldSeaGrid } from './seaGrid.ts'
import { distanceBetween, onChart } from './travel.ts'
import {
  courseFix,
  fixAlong,
  isCourseDone,
  sailCourse,
  startCourse,
  type Course,
} from './voyage.ts'

/**
 * One of the world's other ships as she is today. What never changes (her
 * name, speed, station) lives in `NPCS`; this is only what a save needs.
 */
export type NpcShip = {
  id: NpcId
  /** Where she is at dawn. */
  at: GeoPoint
  /** Where she is sailing; undefined while she rests. */
  course?: Course
  /** A merchant's port: where she lies now, or where she is bound. */
  port?: PortId
  /** Days she still waits before sailing on. */
  restDays: number
  /** Set while she hunts someone: who, and for how many days so far. */
  chase?: Chase
  /**
   * Set once she is sunk or taken: she is off the sea until a new ship
   * replaces her, `restDays` from now.
   */
  gone?: true
  /** A merchant's cargo as a share of her hold, 0 empty to 1 full; set as she leaves port. */
  load?: number
  /** The one good she carries this voyage, when her timetable says so: the silver fleet's silver. */
  freight?: GoodId
  /** Her captain, once the world has kept track of him; the first one she had until then. */
  captain?: NpcCaptain
}

/** Whom a ship is hunting: the player, or (for a warship) a pirate. */
export type ChaseTarget = 'player' | NpcId

export type Chase = {
  target: ChaseTarget
  days: number
  /** Set when a squadron hunts the player to detain her for her bad standing with its crown. */
  arrest?: true
}

export type Fleet = readonly NpcShip[]

/** Tries at picking a spot of open water on a station before giving up for the day. */
const STATION_TRIES = 12

const pick = <T>(rng: Rng, items: readonly T[]): T => {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) throw new Error('Nothing to pick from')
  return item
}

/** A random point of open water on the station, or undefined if none turned up. */
/** A cruiser sails to a spot only if the way there is at most this many times the straight line. */
const STATION_DETOUR = 2.5

const spotOnStation = (station: Station, rng: Rng): GeoPoint | undefined => {
  const grid = seaGrid()
  for (let i = 0; i < STATION_TRIES; i++) {
    const miles = station.radius * Math.sqrt(rng())
    const angle = rng() * 2 * Math.PI
    const lat = station.centre.lat + (miles * Math.cos(angle)) / 60
    const lon =
      station.centre.lon +
      (miles * Math.sin(angle)) / (60 * Math.cos((station.centre.lat * Math.PI) / 180))
    const spot = onChart({ lat, lon })
    if (isAtSea(isOnGrid(grid, spot) ? grid : worldSeaGrid(), spot)) return spot
  }
  return undefined
}

/**
 * The open ports a merchant trades with: those of her waters, and only
 * Europe's for a ship that is no ocean-goer.
 */
export const traderPorts = (id: NpcId): readonly PortId[] => {
  const spec: NpcSpec = NPCS[id]
  if (spec.kind !== 'trader') return []
  const waters: readonly RegionId[] = SHIP_TYPES[spec.type].oceanGoing
    ? (spec.waters ?? ['europe'])
    : ['europe']
  return OPEN_PORT_IDS.filter((port) => waters.includes(PORTS[port].region))
}

/**
 * The sailing a timetabled ship is on today: the last one whose day of the
 * year has come, or last year's last one before the first comes round.
 */
export const legDue = (schedule: readonly ScheduledLeg[], day: number): ScheduledLeg => {
  const today = ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS
  const legs = [...schedule].sort((a, b) => a.sailsOn - b.sailsOn)
  const leg = legs.filter(({ sailsOn }) => sailsOn <= today).at(-1) ?? legs.at(-1)
  if (!leg) throw new Error('A timetable with no sailings')
  return leg
}

/** Days until a timetable's next sailing, 0 on the day itself. */
export const daysToSailing = (
  schedule: readonly ScheduledLeg[],
  day: number,
): { leg: ScheduledLeg; days: number } => {
  const today = ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS
  const waits = schedule.map((leg) => ({ leg, days: (leg.sailsOn - today + YEAR_DAYS) % YEAR_DAYS }))
  const next = waits.sort((a, b) => a.days - b.days)[0]
  if (!next) throw new Error('A timetable with no sailings')
  return next
}

/**
 * A timetabled ship's day: she lies in the port her last sailing took her to,
 * and on the day of the next one sets out, laden with its cargo if it has one.
 */
const scheduledDay = (
  ship: NpcShip,
  spec: NpcSpec,
  schedule: readonly ScheduledLeg[],
  rng: Rng,
  day: number,
): NpcShip => {
  if (isUnderWay(ship.course)) {
    const course = sailCourse(ship.course, spec.speed)
    const at = courseFix(course).at
    if (!isCourseDone(course)) return { ...ship, course, at }
    const { course: _arrived, freight: _unloaded, load: _landed, ...rest } = ship
    return { ...rest, at, restDays: 0 }
  }
  const leg = legDue(schedule, day)
  if (ship.port === leg.to) return ship
  const path = findSeaPath(ship.at, PORT_POSITIONS[leg.to])
  if (!path) return ship
  const course = sailCourse(startCourse(path), spec.speed)
  const { freight: _old, load: _oldLoad, ...rest } = ship
  return {
    ...rest,
    course,
    at: courseFix(course).at,
    port: leg.to,
    restDays: 0,
    ...(spec.kind === 'trader' && { load: leg.cargo ? 1 : rollLoad(rng) }),
    ...(leg.cargo && { freight: leg.cargo }),
  }
}

/** Where a ship chooses to go next: another port, or another spot on her station. */
const nextLeg = (
  spec: NpcSpec,
  ship: NpcShip,
  rng: Rng,
): { course: Course; port?: PortId; load?: number } | undefined => {
  if (spec.kind === 'trader') {
    const port = pick(
      rng,
      traderPorts(ship.id).filter((id) => id !== ship.port),
    )
    const path = findSeaPath(ship.at, PORT_POSITIONS[port])
    return path && { course: startCourse(path), port, load: rollLoad(rng) }
  }
  const spot = spotOnStation(spec.station, rng)
  const path = spot && findSeaPath(ship.at, spot)
  // A spot behind a cape (the Pacific side of Panama) is no place to cruise.
  if (!spot || !path || path.distance > STATION_DETOUR * distanceBetween(ship.at, spot) + 100)
    return undefined
  return { course: startCourse(path) }
}

const restAfterLeg = (spec: NpcSpec, rng: Rng): number => {
  const days = spec.kind === 'trader' ? TRADER_REST_DAYS : CRUISER_REST_DAYS
  return randomInt(rng, days.min, days.max)
}

/**
 * How full a merchant sails: some go out empty to look for a cargo, some
 * laden to the gunwales, the rest somewhere between.
 */
export const rollLoad = (rng: Rng): number => {
  const roll = rng()
  if (roll < EMPTY_HOLD_CHANCE) return 0
  if (roll < EMPTY_HOLD_CHANCE + FULL_HOLD_CHANCE) return 1
  return Math.round((PART_LOAD_MIN + rng() * (1 - PART_LOAD_MIN)) * 100) / 100
}

/** True when she is off the sea: sunk or taken, and not yet replaced. */
export const isGone = (ship: NpcShip): boolean => ship.gone === true

/** True when nobody at sea can see her: in harbour, or sunk and not yet replaced. */
export const isOutOfSight = (ship: NpcShip): boolean => isGone(ship) || isInPort(ship)

/** The ships out on the sea today, leaving out those sunk and not yet replaced. */
export const afloat = (fleet: Fleet): Fleet => fleet.filter((ship) => !isGone(ship))

/** She is sunk or taken: off the sea until a new ship of hers is fitted out. */
export const sinkShip = (ship: NpcShip, rng: Rng): NpcShip => {
  const { course: _sunk, chase: _over, load: _lost, port: _none, freight: _gone, ...rest } = ship
  const days = REPLACEMENT_DAYS[NPCS[ship.id].kind]
  return { ...rest, gone: true, restDays: randomInt(rng, days.min, days.max) }
}

/**
 * A new ship takes the place of the one lost: a merchant in her home port,
 * ready to sail, a cruiser somewhere on her station.
 */
const replacement = (ship: NpcShip, rng: Rng): NpcShip => {
  const spec: NpcSpec = NPCS[ship.id]
  const captain = freshCaptain(ship.id, captainOf(ship).generation + 1)
  if (spec.kind === 'trader')
    return {
      id: ship.id,
      at: PORT_POSITIONS[spec.homePort],
      port: spec.homePort,
      restDays: 0,
      captain,
    }
  const at = spotOnStation(spec.station, rng) ?? spec.station.centre
  return { id: ship.id, at, restDays: 1, captain }
}

/** True while a ship lies in harbour, out of sight on the map: a merchant, or a fleet between sailings. */
export const isInPort = (ship: NpcShip): boolean =>
  ship.course === undefined && ship.port !== undefined

/**
 * The world's ships on the first day, already about their business:
 * merchants partway between ports, cruisers somewhere on their stations.
 */
export const createFleet = (rng: Rng, day = 0): Fleet =>
  NPC_IDS.map((id): NpcShip => {
    const spec: NpcSpec = NPCS[id]
    if (spec.schedule) {
      const port = legDue(spec.schedule, day).to
      return { id, at: PORT_POSITIONS[port], port, restDays: 0 }
    }
    if (spec.kind === 'trader') {
      const ship: NpcShip = {
        id,
        at: PORT_POSITIONS[spec.homePort],
        port: spec.homePort,
        restDays: 0,
      }
      const leg = nextLeg(spec, ship, rng)
      if (!leg) return ship
      const course = sailCourse(leg.course, rng() * leg.course.path.distance * 0.8)
      return { ...ship, ...leg, course, at: courseFix(course).at }
    }
    const at = spotOnStation(spec.station, rng) ?? spec.station.centre
    return { id, at, restDays: randomInt(rng, CRUISER_REST_DAYS.min, CRUISER_REST_DAYS.max) }
  })

const isUnderWay = (course: Course | undefined): course is Course =>
  course !== undefined && !isCourseDone(course)

/**
 * One ship's day: rest, or set out, or sail on and perhaps arrive. A cruiser
 * keeps her finished course while she drifts, so she still faces the way she
 * came instead of swinging round; a hunter never rests, her prey sets her course.
 */
const shipDay = (ship: NpcShip, rng: Rng, day: number): NpcShip => {
  const spec: NpcSpec = NPCS[ship.id]
  if (ship.gone) return ship.restDays > 1 ? { ...ship, restDays: ship.restDays - 1 } : replacement(ship, rng)
  if (ship.chase) {
    if (!isUnderWay(ship.course)) return ship
    const course = sailCourse(ship.course, spec.speed)
    return { ...ship, course, at: courseFix(course).at }
  }
  if (spec.schedule) return scheduledDay(ship, spec, spec.schedule, rng, day)
  if (ship.restDays > 0) return { ...ship, restDays: ship.restDays - 1 }
  const leg = isUnderWay(ship.course) ? { course: ship.course } : nextLeg(spec, ship, rng)
  if (!leg) return { ...ship, restDays: 1 }
  const course = sailCourse(leg.course, spec.speed)
  const at = courseFix(course).at
  if (!isCourseDone(course)) return { ...ship, ...leg, course, at }
  const restDays = restAfterLeg(spec, rng)
  if (spec.kind !== 'trader') return { ...ship, ...leg, course, at, restDays }
  const { course: _arrived, ...rest } = { ...ship, ...leg }
  return { ...rest, at, restDays }
}

/** A day passes for every other ship on the map; `day` is the new day, for the fleets' timetables. */
export const advanceFleet = (fleet: Fleet, rng: Rng, day = 0): Fleet =>
  fleet.map((ship) => shipDay(ship, rng, day))

/** Miles a ship sails each day. */
export const npcSpeed = (ship: NpcShip): number => NPCS[ship.id].speed

/**
 * True while she lies still today: resting with no prey to follow. Such a
 * ship keeps her old course only to face the way she came; she does not sail it.
 */
export const isResting = (ship: NpcShip): boolean => ship.chase === undefined && ship.restDays > 0

/** Miles along her course she has sailed `dayFraction` of the way through today. */
export const sailedBy = (ship: NpcShip, dayFraction: number): number => {
  const { course } = ship
  if (!course) return 0
  if (isGone(ship) || isResting(ship)) return course.sailed
  const share = Math.min(1, Math.max(0, dayFraction))
  return Math.min(course.path.distance, course.sailed + share * npcSpeed(ship))
}

/**
 * Where she is `dayFraction` of the way through today (1 is dusk), exactly as
 * `advanceFleet` will move her, so the map and the hunt see her in the same place.
 */
export const positionAt = (ship: NpcShip, dayFraction: number): GeoPoint =>
  ship.course ? fixAlong(ship.course.path, sailedBy(ship, dayFraction)).at : ship.at

/** Turns a hunter towards where her prey will be: a fresh sea path from where she is. */
export const headFor = (ship: NpcShip, to: GeoPoint): NpcShip => {
  const path = findSeaPath(ship.at, to)
  return path ? { ...ship, course: startCourse(path), restDays: 0 } : ship
}

/** The hunt is over: she turns for a fresh spot on her station. */
export const giveUpChase = (ship: NpcShip, rng: Rng): NpcShip => {
  const { chase: _over, course: _dropped, ...rest } = ship
  const spec: NpcSpec = NPCS[ship.id]
  if (spec.schedule) {
    // A fleet ship turns back to her timetable: tomorrow she sets her course for its port.
    const { port: _bound, ...free } = rest
    return { ...free, restDays: 0 }
  }
  const leg = nextLeg(spec, rest, rng)
  return leg ? { ...rest, ...leg, restDays: 0 } : { ...rest, restDays: 0 }
}
