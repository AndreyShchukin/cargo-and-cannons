import { RUMOUR_PRICE, sailorsIn, type RumourError } from '../engine/rumours.ts'
import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { HOME_WATERS_RANGE, SIGHT_RANGE } from '../data/player.ts'
import type { OfficerRole } from '../data/crew.ts'
import {
  createCrew,
  dismissOfficer,
  dismissSailors,
  fitCrew,
  hireOfficer,
  hireSailors,
  payWages,
  shipSpeedWith,
  tradeTerms,
  type Crew,
  type CrewError,
  type CrewResult,
  rescueBroke,
} from '../engine/crew.ts'
import { createFog, revealAlong, revealAround, type FogMask } from '../engine/fog.ts'
import {
  advanceMarketDay,
  createMarket,
  type MarketState,
  type PortStocks,
} from '../engine/market.ts'
import { withRng, type RngState } from '../engine/rng.ts'
import { advanceFleet, createFleet, type Fleet } from '../engine/fleet.ts'
import {
  advanceYards,
  buyCannons,
  buyReadyShip,
  payUpkeep,
  repairShip,
  sellCannons,
  type CannonError,
  type RepairError,
  collectOrder,
  createShip,
  createYards,
  placeOrder,
  type OwnedShip,
  type ShipDeal,
  type ShipOrder,
  type ShipyardError,
  type Yards,
} from '../engine/shipyard.ts'
import type { ShipTypeId } from '../data/ships.ts'
import {
  addReports,
  buyWorkshop,
  createEstate,
  produceDay,
  storeGoods,
  takeGoods,
  type BuyWorkshopError,
  type Estate,
  type EstateResult,
  type ProductionReport,
  type StorageError,
} from '../engine/production.ts'
import { buy, createPlayer, sell, type Player, type TradeError } from '../engine/trade.ts'
import type { WorkshopId } from '../data/workshops.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { findSeaPath, type SeaPath } from '../engine/navigation.ts'
import { travelDays } from '../engine/travel.ts'
import { applySeaEvent, rollSeaEvent, runAfter, type SeaEvent } from '../engine/events.ts'
import {
  battleSpoils,
  fightRound,
  fleeChance,
  payTribute,
  callOffChases,
  pursuePlayer,
  settleBattle,
  startBattle,
  type Encounter,
  type Tactic,
} from '../engine/battle.ts'
import {
  BEATEN_PIRATE_REST_DAYS,
  NEWCOMER_QUIET_DAYS,
  QUIET_DAYS,
  type PirateId,
} from '../data/battle.ts'
import { NPCS } from '../data/fleet.ts'
import {
  courseFix,
  fixAlong,
  isCourseDone,
  milesLeft,
  sailCourse,
  startCourse,
  stretchOf,
  type Course,
} from '../engine/voyage.ts'

/** Bump when the shape of GameState changes, so old saves can be detected. */
export const GAME_STATE_VERSION = 10

export const STARTING_PORT: PortId = 'lisbon'

/** The whole game as one plain, JSON-serializable object. */
export type GameState = {
  version: typeof GAME_STATE_VERSION
  day: number
  /** In harbour, or somewhere at sea. */
  location: Location
  /** Where the ship is sailing; undefined in port or lying at anchor at sea. */
  voyage?: Voyage
  market: MarketState
  player: Player
  /** Workshops and warehouses the player owns in ports. */
  estate: Estate
  /** The player's ship; her speed and hold are copied into `shipSpeed` and the player's hold. */
  ship: OwnedShip
  /** Nautical miles per day at sea, for this ship with this crew. */
  shipSpeed: number
  /** Sailors and officers aboard. */
  crew: Crew
  /** Days since the ship last left a port; long voyages breed sickness. */
  daysAtSea: number
  /** Share of a day's run she makes today: less after a storm, more with a fair wind. */
  run: number
  /** A pirate alongside, and the fight if there is one; the clock waits while it lasts. */
  encounter?: Encounter
  /** No pirate attacks before this day: the seas stay quiet for a while after a meeting. */
  quietUntil: number
  /** Ships ready for sale at each port's yard. */
  yards: Yards
  /** A ship being built for the player, if any. */
  order?: ShipOrder
  /**
   * What the player last saw in each port they left: stocks on the day of
   * departure. Prices elsewhere are known only from these, never live.
   */
  seenMarkets: Partial<Record<PortId, MarketSighting>>
  /** The parts of the map the player has seen; the rest is under fog. */
  explored: FogMask
  /** Merchants, pirates and warships sailing the same seas. */
  fleet: Fleet
  rngState: RngState
}

export type MarketSighting = { day: number; stocks: PortStocks }

/** Where a ship is, or where it is going: a port, or any point at sea. */
export type Location = { kind: 'port'; portId: PortId } | { kind: 'sea'; at: GeoPoint }

export type Voyage = { destination: Location; course: Course }

/** A way to a destination before setting sail, for the map. */
export type VoyagePlan = { destination: Location; path: SeaPath; days: number }

/**
 * Where a ship under way is partway through a day, as the player sees it,
 * and how many miles it has sailed since dawn.
 */
export type MidDay = { at: GeoPoint; milesToday: number }

export type SetCourseError = 'already-there' | 'no-sea-path'

export type SetCourseOutcome = { ok: true; state: GameState } | { ok: false; error: SetCourseError }

export type SailDayOutcome = {
  state: GameState
  /** What the player's workshops made that day. */
  made: ProductionReport
  /** Set on the day the ship reaches its destination. */
  arrived: Location | undefined
  /** Sailors who walked off unpaid that day. */
  deserted: number
  /** What happened at sea at the end of the day, if anything. */
  event: SeaEvent | undefined
}

export type SailOutcome =
  | {
      ok: true
      state: GameState
      plan: VoyagePlan
      /** What the player's workshops made while the ship was at sea. */
      made: ProductionReport
    }
  | { ok: false; error: SetCourseError }

/** Trading and the estate work only in harbour. */
export type AtSeaError = 'at-sea'

export type TradeOutcome =
  | { ok: true; state: GameState; total: number; profit: number }
  | { ok: false; error: TradeError | AtSeaError }

export type EstateOutcome<E> = { ok: true; state: GameState } | { ok: false; error: E | AtSeaError }

export type DayOutcome = {
  state: GameState
  made: ProductionReport
  /** Sailors who walked off unpaid that day. */
  deserted: number
}

export const createGame = (seed: number): GameState => {
  const [{ fleet, yards }, rngState] = withRng(seed >>> 0, (rng) => ({
    fleet: createFleet(rng),
    yards: createYards(1, rng),
  }))
  const ship = createShip()
  const crew = createCrew(ship.type)
  return {
    version: GAME_STATE_VERSION,
    day: 1,
    location: { kind: 'port', portId: STARTING_PORT },
    market: createMarket(),
    player: createPlayer(),
    estate: createEstate(),
    ship,
    shipSpeed: shipSpeedWith(crew, ship.type),
    crew,
    daysAtSea: 0,
    run: 1,
    quietUntil: NEWCOMER_QUIET_DAYS,
    yards,
    seenMarkets: {},
    explored: revealAround(createFog(), PORT_POSITIONS[STARTING_PORT], HOME_WATERS_RANGE),
    fleet,
    rngState,
  }
}

/** The port the ship lies in, or undefined at sea. */
export const dockedPort = (state: GameState): PortId | undefined =>
  state.location.kind === 'port' ? state.location.portId : undefined

const positionOf = (location: Location): GeoPoint =>
  location.kind === 'port' ? PORT_POSITIONS[location.portId] : location.at

/** Where the ship is now, in port or at sea. */
export const shipPosition = (state: GameState): GeoPoint => positionOf(state.location)

const trade =
  (execute: typeof buy) =>
  (state: GameState, goodId: GoodId, quantity: number): TradeOutcome => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    const { market, player } = state
    const terms = tradeTerms(state.crew)
    const result = execute({ market, player, portId, goodId, quantity, terms })
    if (!result.ok) return result
    return {
      ok: true,
      state: { ...state, market: result.market, player: result.player },
      total: result.total,
      profit: result.profit,
    }
  }

/** Buy in the port the player is in now. */
export const buyGoods = trade(buy)

/** Sell in the port the player is in now. */
export const sellGoods = trade(sell)

/** One day passes for the whole world: markets recover, workshops work, other ships sail. */
export const passDay = (state: GameState): DayOutcome => {
  const [market, afterMarket] = withRng(state.rngState, (rng) =>
    advanceMarketDay(state.market, rng),
  )
  const day = state.day + 1
  const [{ fleet, yards }, rngState] = withRng(afterMarket, (rng) => ({
    fleet: advanceFleet(state.fleet, rng),
    yards: advanceYards(state.yards, day, rng),
  }))
  const { estate, made } = produceDay(state.estate)
  const upkept = payUpkeep(state.player, state.ship)
  const { ship } = upkept
  const paid = payWages(upkept.player, state.crew, state.location.kind === 'port')
  const { player, crew, deserted } = paid
  const next = { ...state, day, market, fleet, yards, rngState, estate, player, ship, crew }
  return { state: { ...next, shipSpeed: shipSpeedWith(crew, ship.type) }, made, deserted }
}

export const advanceDay = (state: GameState): GameState => passDay(state).state

const applyEstate = <E>(state: GameState, result: EstateResult<E>): EstateOutcome<E> =>
  result.ok
    ? { ok: true, state: { ...state, estate: result.estate, player: result.player } }
    : result

/** Buy a workshop in the port the player is in now. */
export const buyWorkshopHere = (
  state: GameState,
  workshopId: WorkshopId,
): EstateOutcome<BuyWorkshopError> => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  return applyEstate(
    state,
    buyWorkshop({ estate: state.estate, player: state.player, portId, workshopId }),
  )
}

const storage =
  (move: typeof storeGoods) =>
  (state: GameState, goodId: GoodId, quantity: number): EstateOutcome<StorageError> => {
    const portId = dockedPort(state)
    if (!portId) return { ok: false, error: 'at-sea' }
    return applyEstate(
      state,
      move({ estate: state.estate, player: state.player, portId, goodId, quantity }),
    )
  }

export type RumourOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: RumourError | AtSeaError }

/**
 * Buy a round for sailors from another port in this tavern and hear what
 * goods cost there now. The news goes into the player's record of prices.
 */
export const hearRumour = (state: GameState, about: PortId): RumourOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  if (!sailorsIn(portId, state.day).includes(about)) return { ok: false, error: 'no-such-sailors' }
  if (state.seenMarkets[about]?.day === state.day) return { ok: false, error: 'already-known' }
  if (state.player.gold < RUMOUR_PRICE) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold - RUMOUR_PRICE },
      seenMarkets: {
        ...state.seenMarkets,
        [about]: { day: state.day, stocks: state.market[about] },
      },
    },
  }
}

export type ShipyardOutcome =
  | { ok: true; state: GameState; deal?: ShipDeal }
  | { ok: false; error: ShipyardError | AtSeaError }

const withShip = (state: GameState, player: Player, ship: OwnedShip): GameState => {
  const crew = fitCrew(state.crew, ship.type)
  return { ...state, player, ship, crew, shipSpeed: shipSpeedWith(crew, ship.type) }
}

export type CrewOutcome =
  | { ok: true; state: GameState }
  | { ok: false; error: CrewError | AtSeaError }

const withCrew = (state: GameState, result: CrewResult): CrewOutcome =>
  result.ok
    ? {
        ok: true,
        state: {
          ...state,
          player: result.player,
          crew: result.crew,
          shipSpeed: shipSpeedWith(result.crew, state.ship.type),
        },
      }
    : result

/** Sign on sailors from this port's tavern. */
export const hireSailorsHere = (state: GameState, quantity: number): CrewOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { player, crew, ship, day } = state
  return withCrew(state, hireSailors({ player, crew, type: ship.type, portId, day, quantity }))
}

/** Put sailors ashore in this port. */
export const dismissSailorsHere = (state: GameState, quantity: number): CrewOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  return withCrew(state, dismissSailors(state.player, state.crew, quantity))
}

/** Sign on the officer sitting in this port's tavern today. */
export const hireOfficerHere = (state: GameState): CrewOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  return withCrew(state, hireOfficer(state.player, state.crew, portId, state.day))
}

/** Let an officer go in this port. */
export const dismissOfficerHere = (state: GameState, role: OfficerRole): CrewOutcome => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  return withCrew(state, dismissOfficer(state.player, state.crew, role))
}

/** Buy a ship this port's yard has ready, trading in the old one. */
export const buyShipHere = (state: GameState, type: ShipTypeId): ShipyardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { player, ship } = state
  const result = buyReadyShip({ player, ship, yard: state.yards[portId], portId, type })
  if (!result.ok) return result
  const yards = { ...state.yards, [portId]: result.yard }
  return {
    ok: true,
    state: { ...withShip(state, result.player, result.ship), yards },
    deal: result.deal,
  }
}

/** Order a ship from this port's yard, paying the deposit. */
export const orderShipHere = (state: GameState, type: ShipTypeId): ShipyardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { player, order, day } = state
  const result = placeOrder({ player, order, portId, type, day })
  if (!result.ok) return result
  return { ok: true, state: { ...state, player: result.player, order: result.order } }
}

export type RefitOutcome<E> = { ok: true; state: GameState } | { ok: false; error: E | AtSeaError }

const refit =
  <E>(
    run: (
      player: Player,
      ship: OwnedShip,
      quantity: number,
    ) => { ok: true; player: Player; ship: OwnedShip } | { ok: false; error: E },
  ) =>
  (state: GameState, quantity: number): RefitOutcome<E> => {
    if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
    const result = run(state.player, state.ship, quantity)
    if (!result.ok) return result
    return { ok: true, state: { ...state, player: result.player, ship: result.ship } }
  }

/** Buy cannons at this port's yard into empty gun ports. */
export const buyCannonsHere = refit<CannonError>(buyCannons)

/** Sell cannons back to this port's yard. */
export const sellCannonsHere = refit<CannonError>(sellCannons)

/** Mend the hull at this port's yard, as far as the purse allows. */
export const repairHere = (state: GameState): RefitOutcome<RepairError> =>
  refit<RepairError>((player, ship) => repairShip(player, ship))(state, 1)

/** Take the ordered ship in the port that built her. */
export const collectShipHere = (state: GameState): ShipyardOutcome => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { player, ship, order, day } = state
  const result = collectOrder({ player, ship, order, portId, day })
  if (!result.ok) return result
  const { order: _collected, ...rest } = withShip(state, result.player, result.ship)
  return { ok: true, state: rest, deal: result.deal }
}

/** Unload from the hold into the player's warehouse in this port. */
export const storeGoodsHere = storage(storeGoods)

/** Load from the player's warehouse in this port onto the ship. */
export const takeGoodsHere = storage(takeGoods)

const isSamePlace = (a: Location, b: Location): boolean =>
  a.kind === 'port' && b.kind === 'port'
    ? a.portId === b.portId
    : positionOf(a).lat === positionOf(b).lat && positionOf(a).lon === positionOf(b).lon

/**
 * The way by sea from where the ship is to any port or point at sea, and
 * the days it takes. Undefined when the ship is already there, or the point
 * is inland.
 */
export const planVoyage = (state: GameState, destination: Location): VoyagePlan | undefined => {
  if (isSamePlace(state.location, destination)) return undefined
  const path = findSeaPath(shipPosition(state), positionOf(destination))
  if (!path) return undefined
  return { destination, path, days: travelDays(path.distance, state.shipSpeed) }
}

/**
 * The state with the ship moved to where it is partway through today, and
 * the sea it passed on the way since dawn uncovered. The day itself goes on.
 */
const atMidDay = (state: GameState, midDay: MidDay | undefined): GameState => {
  const { voyage } = state
  if (!voyage || !midDay) return state
  const { course } = voyage
  const dawn = Math.max(0, course.sailed)
  const sailedToday = stretchOf(course.path, dawn, course.sailed + midDay.milesToday)
  return {
    ...state,
    location: { kind: 'sea', at: midDay.at },
    explored: revealAlong(state.explored, [...sailedToday, midDay.at], SIGHT_RANGE),
  }
}

/**
 * Points the ship at a destination. Leaving a port, the player remembers its
 * market as it is today. No time passes until `sailDay`.
 *
 * Turning while under way, pass `midDay`: the new course starts where the
 * ship is now, and the miles already sailed today count against today's
 * run, so the ship never jumps back to where it was at dawn. Setting out
 * partway through a day, `midDay` says how much of it has gone, so the ship
 * leaves now instead of from where she would have been at dawn.
 */
export const setCourse = (
  state: GameState,
  destination: Location,
  midDay?: MidDay,
): SetCourseOutcome => {
  const here = atMidDay(state, midDay)
  if (isSamePlace(here.location, destination)) return { ok: false, error: 'already-there' }
  const plan = planVoyage(here, destination)
  if (!plan) return { ok: false, error: 'no-sea-path' }
  const portId = dockedPort(here)
  const seenMarkets = portId
    ? { ...here.seenMarkets, [portId]: { day: here.day, stocks: here.market[portId] } }
    : here.seenMarkets
  const milesToday = midDay ? midDay.milesToday : 0
  return {
    ok: true,
    state: {
      ...here,
      seenMarkets,
      location: { kind: 'sea', at: shipPosition(here) },
      voyage: { destination, course: startCourse(plan.path, milesToday) },
    },
  }
}

/** Miles the ship makes today: her speed, cut by a storm or helped by a fair wind. */
export const milesToday = (state: GameState): number => state.shipSpeed * state.run

/** Days still to sail on the current voyage; 0 when not under way. */
export const daysToGo = (state: GameState): number =>
  state.voyage ? travelDays(milesLeft(state.voyage.course), state.shipSpeed) : 0

/**
 * One day passes for the whole world while the ship sails a day's distance
 * along its course. On the last day it reaches the destination: a port to
 * dock in, or a point at sea to lie at anchor.
 */
export const sailDay = (state: GameState): SailDayOutcome => {
  const passed = passDay(state)
  const { voyage } = state
  if (!voyage) return { ...passed, arrived: undefined, event: undefined }
  const course = sailCourse(voyage.course, milesToday(state))
  const sailedToday = stretchOf(course.path, voyage.course.sailed, course.sailed)
  const explored = revealAlong(state.explored, sailedToday, SIGHT_RANGE)
  if (isCourseDone(course)) {
    const { voyage: _done, ...rest } = passed.state
    const isHome = voyage.destination.kind === 'port'
    const rescued = isHome ? rescueBroke(rest.player, rest.crew, rest.ship.type) : rest
    // Safe in harbour, no pirate can follow her in.
    const [fleet, rngState] = isHome
      ? withRng(rest.rngState, (rng) => callOffChases(rest.fleet, rng))
      : [rest.fleet, rest.rngState]
    return {
      state: {
        ...rest,
        fleet,
        rngState,
        player: rescued.player,
        crew: rescued.crew,
        shipSpeed: shipSpeedWith(rescued.crew, rest.ship.type),
        explored,
        location: voyage.destination,
        run: 1,
        daysAtSea: isHome ? 0 : rest.daysAtSea + 1,
      },
      made: passed.made,
      arrived: voyage.destination,
      deserted: passed.deserted,
      event: undefined,
    }
  }
  const at = courseFix(course).at
  const sailed: GameState = {
    ...passed.state,
    explored,
    location: { kind: 'sea', at },
    voyage: { ...voyage, course },
    daysAtSea: passed.state.daysAtSea + 1,
  }
  const [{ event, after, pursuit }, rngState] = withRng(sailed.rngState, (rng) => {
    const event = rollSeaEvent({ ...sailed, at }, rng)
    const after = event ? applySeaEvent(sailed, event) : sailed
    const shipSpeed = shipSpeedWith(after.crew, after.ship.type)
    const next = fixAlong(course.path, course.sailed + shipSpeed * runAfter(event)).at
    const quarry = { at, next, canBeSpotted: sailed.day >= sailed.quietUntil }
    return { event, after, pursuit: pursuePlayer(sailed.fleet, quarry, rng) }
  })
  const pirate = pursuit.caught
  return {
    state: {
      ...sailed,
      ...after,
      fleet: pursuit.fleet,
      rngState,
      run: runAfter(event),
      shipSpeed: shipSpeedWith(after.crew, after.ship.type),
      ...(pirate && { encounter: { pirate }, quietUntil: sailed.day + QUIET_DAYS }),
    },
    made: passed.made,
    arrived: undefined,
    deserted: passed.deserted,
    event,
  }
}

/** Stops where the ship is, partway through the day if given, and lies at anchor at sea. */
export const dropAnchor = (state: GameState, midDay?: MidDay): GameState => {
  const { voyage: _stopped, ...rest } = atMidDay(state, midDay)
  return rest
}

/** The longest voyage the game allows, a guard against a course that never ends. */
const MAX_VOYAGE_DAYS = 365

/**
 * Sails all the way to a destination at once: every day at sea passes for
 * the whole world (workshops included), and the ship arrives.
 */
export const sailTo = (state: GameState, destination: Location): SailOutcome => {
  const plan = planVoyage(state, destination)
  const set = setCourse(state, destination)
  if (!set.ok) return set
  if (!plan) return { ok: false, error: 'no-sea-path' }
  let atSea = set.state
  let made: ProductionReport = {}
  for (let day = 0; day < MAX_VOYAGE_DAYS; day++) {
    const sailed = sailDay(atSea)
    atSea = sailed.state
    made = addReports(made, sailed.made)
    // A pirate alongside stops the passage: the player must deal with her first.
    if (sailed.arrived || atSea.encounter) break
  }
  return { ok: true, state: atSea, plan, made }
}

/** Shorthand for a port as a destination. */
export const toPort = (portId: PortId): Location => ({ kind: 'port', portId })

export type EncounterError = 'no-encounter' | 'already-fighting' | 'not-fighting'

export type EncounterOutcome =
  | { ok: true; state: GameState; escaped?: boolean }
  | { ok: false; error: EncounterError }

/** The pirate goes back to her station to rest, and may not show herself for a while. */
const sendPirateAway = (fleet: Fleet, pirate: PirateId, restDays: number): Fleet =>
  fleet.map((ship) => {
    if (ship.id !== pirate) return ship
    const { course: _dropped, ...resting } = ship
    const spec = NPCS[pirate]
    return { ...resting, at: spec.station.centre, restDays }
  })

const withoutEncounter = (state: GameState): GameState => {
  const { encounter: _over, ...rest } = state
  return rest
}

/** Try to outsail the pirate. Fail, and she brings you to battle. */
export const fleeEncounter = (state: GameState): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  const chance = fleeChance(encounter.pirate, state.shipSpeed, state.crew)
  const [outcome, rngState] = withRng(state.rngState, (rng) =>
    rng() < chance ? undefined : startBattle(encounter.pirate, rng),
  )
  if (!outcome) return { ok: true, state: { ...withoutEncounter(state), rngState }, escaped: true }
  return {
    ok: true,
    state: { ...state, rngState, encounter: { ...encounter, battle: outcome, fledFailed: true } },
    escaped: false,
  }
}

/** Pay the pirates what they ask, in gold and then in goods, and sail on. */
export const payOffEncounter = (state: GameState): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  return { ok: true, state: { ...withoutEncounter(state), player: payTribute(state.player) } }
}

/** Run out the guns and fight. */
export const fightEncounter = (state: GameState): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  if (encounter.battle) return { ok: false, error: 'already-fighting' }
  const [battle, rngState] = withRng(state.rngState, (rng) => startBattle(encounter.pirate, rng))
  return { ok: true, state: { ...state, rngState, encounter: { ...encounter, battle } } }
}

/** One round of the battle with the chosen tactic; the last one settles the spoils. */
export const fightRoundHere = (state: GameState, tactic: Tactic): EncounterOutcome => {
  const { encounter } = state
  if (!encounter) return { ok: false, error: 'no-encounter' }
  const { battle } = encounter
  if (!battle || battle.end) return { ok: false, error: 'not-fighting' }
  const [{ result, spoils }, rngState] = withRng(state.rngState, (rng) => {
    const result = fightRound({ battle, ship: state.ship, crew: state.crew, tactic }, rng)
    return { result, spoils: result.battle.end ? battleSpoils(result.battle, rng) : undefined }
  })
  const { ship, crew } = result
  const isBeaten = result.battle.end === 'sunk' || result.battle.end === 'captured'
  return {
    ok: true,
    state: {
      ...state,
      rngState,
      ship,
      crew,
      shipSpeed: shipSpeedWith(crew, ship.type),
      player: spoils ? settleBattle(state.player, spoils) : state.player,
      fleet: isBeaten
        ? sendPirateAway(state.fleet, battle.pirate, BEATEN_PIRATE_REST_DAYS)
        : state.fleet,
      encounter: { ...encounter, battle: result.battle, ...(spoils && { spoils }) },
    },
  }
}

/** The battle is over and its card read: sail on. */
export const closeEncounter = (state: GameState): GameState =>
  state.encounter?.battle?.end ? withoutEncounter(state) : state
