import { portDues } from './dues.ts'
import {
  CONVOY_ADVANCE_DAYS,
  CAPTAIN_BENTS,
  CONVOY_CAPTAIN_NAMES,
  FLEET_CAPTAIN_XP,
  CONVOY_LOG_LENGTH,
  CONVOY_PORT_DAYS,
  CONVOY_PROFIT_SHARE,
  CONVOY_REPAIR_BELOW,
  RAID_CHANCE,
  RAID_HULL_LOSS,
  RAID_QUIET_DAYS,
  RAID_SIGHT,
  CONVOY_UNPAID_DAYS,
  DEFAULT_SELL_MARGIN,
  BASE_CONVOYS,
  LEVELS_PER_CONVOY,
  MAX_ROUTE_STOPS,
  SUPPLY_PRICE_CAP,
} from '../data/convoys.ts'
import { profitXp } from './career.ts'
import {
  captainAt,
  captainCosts,
  captainEscape,
  captainFight,
  captainPace,
  captainSkim,
  captainTrade,
  captainWage,
  fleetCaptainLevel,
  seasoned,
  tavernCeiling,
  type ConvoyCaptain,
} from './fleetCaptains.ts'
import { SAILOR_WAGE } from '../data/crew.ts'
import { SHIP_NAMES } from '../data/shipNames.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import { ISLAND_POSITION } from '../data/island.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { OPEN_PORT_IDS, PORT_IDS, tradedGoods, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import type { Island } from './island.ts'
import { deliver, isWorthTheTrip, suppliesWanted } from './islandSupplies.ts'
import { pricingAt, setStock, unitPrice, type MarketState } from './market.ts'
import {
  freeWarehouseSpace,
  warehouseCapacityIn,
  type Estate,
  type EstatePerks,
} from './production.ts'
import { findSeaPath } from './navigation.ts'
import { createRng } from './rng.ts'
import {
  createShip,
  dailyUpkeep,
  repairCost,
  tradeInValue,
  type OwnedShip,
  type Yard,
} from './shipyard.ts'
import { NPCS, type NpcId } from '../data/fleet.ts'
import { isGone, type Fleet, type NpcShip } from './fleet.ts'
import { pirateWeight } from './patrol.ts'
import { distanceBetween } from './travel.ts'
import { endingOf, withClueLeft } from './village.ts'
import type { ShipOrder } from './shipyard.ts'
import {
  TRADE_SPREAD,
  addToLot,
  quoteBuy,
  quoteSell,
  removeFromLot,
  transferLot,
  type CargoLot,
  type Player,
} from './trade.ts'
import { courseFix, isCourseDone, sailCourse, startCourse, type Course } from './voyage.ts'

/** One good the captain buys in a port, never dearer than the price set. */
export type Purchase = { good: GoodId; maxPrice: number }

/** What the captain does in one port of the route: buy a few goods, each up to a price. */
export type RouteStop = {
  port: PortId
  /** In the order given, each to its share of the room left and no dearer than its price. */
  buys?: readonly Purchase[]
  /** Take all of this good from the player's own warehouse here, as far as the hold allows. */
  load?: GoodId
  /** Put all of this good into the player's own warehouse here instead of selling it. */
  unload?: GoodId
}

/**
 * The round the ship sails, stop after stop and back to the first. In every
 * port the captain sells what he carries if it fetches the margin over what
 * he paid, then buys that port's good.
 */
export type ConvoyRoute = { stops: readonly RouteStop[]; sellMargin: number }

export type { ConvoyCaptain } from './fleetCaptains.ts'

export type ConvoyDeal = { goodId: GoodId; units: number; ducats: number }

/** Why a call in port went worse than it might. */
export type ConvoyNote =
  | 'no-gold'
  | 'unpaid'
  | 'quit'
  | 'no-path'
  | 'escaped'
  | 'beat-pirates'
  | 'robbed'
  | 'repaired'
  | 'recalled'
  | 'dismissed'
  | 'promoted'

/**
 * A standing order that overrides the route: sail to `port` and there either
 * wait (recall), pay off the captain and his men (dismiss), or sell the cargo
 * and the ship to the yard (sell).
 */
export type ConvoyOrderKind = 'recall' | 'dismiss' | 'sell'

export type ConvoyOrder = { kind: ConvoyOrderKind; port: PortId }

/**
 * A standing task instead of a route: load what the island lacks in `port`,
 * bring it there, and come back for more. `leg` is where she is bound, or lies.
 */
export type SupplyRun = { port: PortId; leg: 'port' | 'island' }

export type ConvoyLogEntry = {
  day: number
  /** The pirate she met at sea, if this entry is about a raid. */
  pirate?: NpcId
  port?: PortId
  sold: readonly ConvoyDeal[]
  bought: readonly ConvoyDeal[]
  /** Put into the player's warehouse here; ducats are what the goods had cost. */
  stored?: readonly ConvoyDeal[]
  /** Taken from the player's warehouse here. */
  loaded?: readonly ConvoyDeal[]
  /** Handed over on the island; ducats are what the goods had cost. */
  given?: readonly ConvoyDeal[]
  /** Ducats the sales brought over what the goods had cost, after the captain's share. */
  profit: number
  note?: ConvoyNote
  /** The level her captain reached, when the note says he was promoted. */
  level?: number
}

export type ConvoyCargo = Partial<Record<GoodId, CargoLot>>

/** One of the player's ships sailing under a hired captain. */
export type Convoy = {
  id: string
  /** The ship's name, painted on her stern. */
  name: string
  ship: OwnedShip
  captain?: ConvoyCaptain
  sailors: number
  cargo: ConvoyCargo
  /** Where she is at dawn. */
  at: GeoPoint
  /** The port she lies in; undefined at sea. */
  port?: PortId
  course?: Course
  /** Days she still lies in port loading and unloading. */
  restDays: number
  route?: ConvoyRoute
  /** The player's order; while it stands the captain leaves the route alone. */
  order?: ConvoyOrder
  /** She carries supplies to the island; never beside a route. */
  supply?: SupplyRun
  /** Index of the stop she is bound for, or lying at. */
  next: number
  /** Days in a row her people went unpaid. */
  unpaid: number
  log: readonly ConvoyLogEntry[]
  /** Ducats she has brought in, all told: profits less wages and upkeep. */
  earned: number
  /** Day the player bought her. */
  since: number
  /** No pirate goes after her before this day. */
  quietUntil?: number
}

export type Convoys = readonly Convoy[]

export type ConvoyError =
  | 'too-many'
  | 'not-in-stock'
  | 'not-enough-gold'
  | 'no-ship-here'
  | 'nobody-here'
  | 'has-captain'
  | 'cargo-aboard'
  | 'no-gun-ports'
  | 'no-captain'
  | 'no-order-here'
  | 'not-ready'

export const convoysOf = (convoys: Convoys | undefined): Convoys => convoys ?? []

/** A convoy ship lying in this port without a captain, waiting for one. */
export const idleConvoyIn = (convoys: Convoys | undefined, portId: PortId): Convoy | undefined =>
  convoysOf(convoys).find((convoy) => convoy.port === portId && !convoy.captain)

/** Hands a captain takes aboard: the least the ship sails with. */
export const convoyCrew = (type: ShipTypeId): number => SHIP_TYPES[type].crew.min

/** Ducats a convoy costs a day: the captain, his men and the ship's upkeep. */
export const convoyDailyCost = (convoy: Convoy, perks?: EstatePerks): number => {
  const upkeep = dailyUpkeep(convoy.ship.type, perks?.convoyUpkeep)
  if (!convoy.captain) return upkeep
  const cut = captainCosts(convoy.captain)
  return Math.round(
    captainWage(convoy.captain) +
      convoy.sailors * SAILOR_WAGE * cut.wages +
      upkeep * cut.upkeep,
  )
}

/** Miles a day she makes: her best speed, as far as her captain gets it out of her. */
export const convoySpeed = (convoy: Convoy, perks?: EstatePerks): number =>
  convoy.captain
    ? Math.round(
        SHIP_TYPES[convoy.ship.type].speed *
          captainPace(convoy.captain) *
          (perks?.convoySpeed ?? 1),
      )
    : 0

export const convoyLoad = (cargo: ConvoyCargo): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + (cargo[goodId]?.quantity ?? 0), 0)

const nextId = (convoys: Convoys): string => {
  const taken = new Set(convoys.map(({ id }) => id))
  let n = 1
  while (taken.has(`c${n}`)) n++
  return `c${n}`
}

/** Most ships under hired captains a captain of this level can keep. */
export const convoysAllowed = (level: number): number =>
  BASE_CONVOYS + Math.floor(level / LEVELS_PER_CONVOY)

export type BuyConvoyShipOrder = {
  convoys: Convoys | undefined
  /** Most ships the fleet may hold: convoysAllowed for the captain's level. */
  limit: number
  player: Player
  yard: Yard
  portId: PortId
  type: ShipTypeId
  name: string
  day: number
}

export type BuyConvoyShipResult =
  | { ok: true; convoys: Convoys; player: Player; yard: Yard; convoy: Convoy }
  | { ok: false; error: ConvoyError }

/** A ship just off the yard, lying in port without captain, crew or guns. */
const newConvoy = (
  convoys: Convoys,
  type: ShipTypeId,
  portId: PortId,
  name: string,
  day: number,
): Convoy => ({
  id: nextId(convoys),
  name,
  ship: { ...createShip(type), cannons: 0 },
  sailors: 0,
  cargo: {},
  at: PORT_POSITIONS[portId],
  port: portId,
  restDays: 0,
  next: 0,
  unpaid: 0,
  log: [],
  earned: 0,
  since: day,
})

/** Takes a ship that was given to the captain into the fleet; she waits in port for a captain of her own. */
export const withGivenShip = (
  convoys: Convoys | undefined,
  {
    type,
    cannons,
    name,
    portId,
    day,
  }: Omit<OwnedShip, 'hull'> & {
    name: string
    portId: PortId
    day: number
  },
): Convoys => {
  const fleet = convoysOf(convoys)
  const convoy = newConvoy(fleet, type, portId, name, day)
  return [...fleet, { ...convoy, ship: { ...convoy.ship, cannons } }]
}

/** Buys a second ship off the yard at full price; she waits in port for a captain. */
export const buyConvoyShip = (order: BuyConvoyShipOrder): BuyConvoyShipResult => {
  const { player, yard, portId, type, name, day, limit } = order
  const convoys = convoysOf(order.convoys)
  if (convoys.length >= limit) return { ok: false, error: 'too-many' }
  const index = yard.stock.indexOf(type)
  if (index < 0) return { ok: false, error: 'not-in-stock' }
  const price = SHIP_TYPES[type].price
  if (player.gold < price) return { ok: false, error: 'not-enough-gold' }
  const convoy = newConvoy(convoys, type, portId, name, day)
  return {
    ok: true,
    convoys: [...convoys, convoy],
    player: { ...player, gold: player.gold - price },
    yard: { ...yard, stock: yard.stock.filter((_, i) => i !== index) },
    convoy,
  }
}

export type CollectConvoyOrderInput = {
  convoys: Convoys | undefined
  limit: number
  player: Player
  order: ShipOrder | undefined
  portId: PortId
  name: string
  day: number
}

export type CollectConvoyOrderResult =
  | { ok: true; convoys: Convoys; player: Player; convoy: Convoy; due: number }
  | { ok: false; error: ConvoyError }

/**
 * Takes the ordered ship into the fleet instead of sailing her oneself: the
 * rest of her price is paid, nothing is traded in, and she waits in port
 * for a captain like a ship bought off the yard.
 */
export const collectOrderForConvoy = (input: CollectConvoyOrderInput): CollectConvoyOrderResult => {
  const { player, order, portId, name, day, limit } = input
  const convoys = convoysOf(input.convoys)
  if (!order || order.portId !== portId) return { ok: false, error: 'no-order-here' }
  if (day < order.readyDay) return { ok: false, error: 'not-ready' }
  if (convoys.length >= limit) return { ok: false, error: 'too-many' }
  const due = Math.max(0, SHIP_TYPES[order.type].price - order.paid)
  if (player.gold < due) return { ok: false, error: 'not-enough-gold' }
  const convoy = newConvoy(convoys, order.type, portId, name, day)
  return {
    ok: true,
    convoys: [...convoys, convoy],
    player: { ...player, gold: player.gold - due },
    convoy,
    due,
  }
}

/**
 * The captain waiting in this tavern today; the same day always seats the
 * same man. Most are young; the best of them are a few levels above the
 * player's own, so a greater master finds greater captains.
 */
export const convoyCaptainInTavern = (
  portId: PortId,
  day: number,
  convoys?: Convoys,
  playerLevel = 1,
): ConvoyCaptain => {
  const random = createRng(day * 6007 + PORT_IDS.indexOf(portId) * 88_811 + 401)
  const level = 1 + Math.floor(random() ** 1.5 * tavernCeiling(playerLevel))
  const names = CONVOY_CAPTAIN_NAMES[portId]
  const pick = Math.floor(random() * names.length)
  const bent = CAPTAIN_BENTS[Math.floor(random() * CAPTAIN_BENTS.length)] ?? 'sailor'
  // a man already captaining one of the player's ships is not in the tavern
  const taken = new Set(convoysOf(convoys).map((convoy) => convoy.captain?.name))
  const name = [...names.slice(pick), ...names.slice(0, pick)].find((n) => !taken.has(n))
  return captainAt(name ?? names[pick] ?? names[0], level, bent)
}

export const captainAdvance = (captain: ConvoyCaptain): number =>
  captainWage(captain) * CONVOY_ADVANCE_DAYS

const replace = (convoys: Convoys, convoy: Convoy): Convoys =>
  convoys.map((other) => (other.id === convoy.id ? convoy : other))

export type HireCaptainResult =
  | { ok: true; convoys: Convoys; player: Player; convoy: Convoy }
  | { ok: false; error: ConvoyError }

/** Hires today's captain for the idle ship in this port; he signs on her crew himself. */
export const hireConvoyCaptain = (
  convoys: Convoys | undefined,
  player: Player,
  portId: PortId,
  day: number,
  playerLevel = 1,
): HireCaptainResult => {
  const idle = idleConvoyIn(convoys, portId)
  if (!idle) return { ok: false, error: 'no-ship-here' }
  const captain = convoyCaptainInTavern(portId, day, convoys, playerLevel)
  const advance = captainAdvance(captain) + convoyCrew(idle.ship.type) * SAILOR_HIRE_COST
  if (player.gold < advance) return { ok: false, error: 'not-enough-gold' }
  const convoy: Convoy = {
    ...idle,
    captain,
    sailors: convoyCrew(idle.ship.type),
    unpaid: 0,
  }
  return {
    ok: true,
    convoys: replace(convoysOf(convoys), convoy),
    player: { ...player, gold: player.gold - advance },
    convoy,
  }
}

/** What signing on one sailor for a convoy costs, as in any tavern. */
export const SAILOR_HIRE_COST = 5

/** The stop index to start from: the port she lies in, if it is on the route. */
const startIndex = (convoy: Convoy, route: ConvoyRoute): number => {
  const here = route.stops.findIndex(({ port }) => port === convoy.port)
  return here >= 0 ? here : 0
}

/** Gives the captain a new route; she starts with the stop she lies in, if it is one. */
export const setConvoyRoute = (
  convoys: Convoys | undefined,
  id: string,
  route: ConvoyRoute | undefined,
): Convoys =>
  convoysOf(convoys).map((convoy) => {
    if (convoy.id !== id) return convoy
    // a course laid for the old route is dropped: she sets out afresh from where she is
    const { route: _dropped, order: _order, supply, course, ...rest } = convoy
    if (!route) {
      // at sea without orders she would drift for ever: she makes for the port she was bound for
      const bound = convoy.route?.stops[convoy.next % convoy.route.stops.length]?.port
      const port = convoy.order?.port ?? supply?.port ?? bound
      if ((course || !convoy.port) && port) return { ...rest, next: 0, restDays: 0, order: { kind: 'recall', port } }
      return { ...rest, next: 0 }
    }
    const kept = { ...route, stops: route.stops.slice(0, MAX_ROUTE_STOPS) }
    return { ...rest, route: kept, next: startIndex(convoy, kept) }
  })

/** Sends the captain an order; it replaces his route, and he sets out from where he is. */
export const setConvoyOrder = (
  convoys: Convoys | undefined,
  id: string,
  order: ConvoyOrder,
): Convoys =>
  convoysOf(convoys).map((convoy) => {
    if (convoy.id !== id || !convoy.captain) return convoy
    const { route: _route, supply: _supply, course: _course, ...rest } = convoy
    return { ...rest, order, restDays: 0, next: 0 }
  })

/** Sets the captain to carrying supplies from this port to the island, instead of any route or order. */
export const setConvoySupply = (
  convoys: Convoys | undefined,
  id: string,
  port: PortId,
): Convoys =>
  convoysOf(convoys).map((convoy) => {
    if (convoy.id !== id || !convoy.captain) return convoy
    const { route: _route, order: _order, course, ...rest } = convoy
    // already on her way with a cargo for the island: she brings it there first
    if (convoy.supply?.leg === 'island')
      return { ...rest, ...(course && { course }), supply: { port, leg: 'island' } }
    return { ...rest, supply: { port, leg: 'port' }, restDays: 0, next: 0 }
  })

/** A route between two ports, buying at the first only; the player fills in the rest. */
export const simpleRoute = (from: PortId, to: PortId): ConvoyRoute => ({
  stops: [{ port: from }, { port: to }],
  sellMargin: DEFAULT_SELL_MARGIN,
})

export type SettleConvoyResult =
  | {
      ok: true
      convoys: Convoys
      player: Player
      market: MarketState
      estate: Estate
      /** Ducats the cargo fetched on the market, after the captain's share. */
      cargo: number
      /** Ducats the yard paid for the ship; 0 when only the crew was paid off. */
      ship: number
    }
  | { ok: false; error: ConvoyError }

/**
 * Settles a ship lying in this port at once, the player standing by: her cargo
 * goes to the market at any price, then the yard buys her at the trade-in price
 * (sell), or the captain and his men are paid off and go ashore (dismiss).
 */
export const settleConvoyHere = (
  world: { convoys?: Convoys | undefined; player: Player; market: MarketState; estate: Estate },
  id: string,
  portId: PortId,
  kind: Exclude<ConvoyOrderKind, 'recall'>,
  day: number,
): SettleConvoyResult => {
  const convoys = convoysOf(world.convoys)
  const convoy = convoys.find((other) => other.id === id)
  if (!convoy || convoy.port !== portId || convoy.course)
    return { ok: false, error: 'no-ship-here' }
  if (kind === 'dismiss' && !convoy.captain) return { ok: false, error: 'no-captain' }
  const done = carryOut(convoy, { kind, port: portId }, world, day)
  return {
    ok: true,
    convoys:
      done.soldFor === undefined
        ? replace(convoys, done.convoy)
        : convoys.filter((other) => other.id !== id),
    player: done.player,
    market: done.market,
    estate: done.estate,
    cargo: done.cargoFor,
    ship: done.soldFor ?? 0,
  }
}

/** Most units she can sell here before the price drops below `floor` a unit, after the spread. */
const unitsAbove = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  available: number,
  floor: number,
): number => {
  const stock = market[portId][goodId]
  const pricing = pricingAt(portId, goodId)
  let units = 0
  while (
    units < available &&
    unitPrice(goodId, stock + units + 1, pricing) * (1 - TRADE_SPREAD) >= floor
  ) {
    units++
  }
  return units
}

/** Most units she can buy here before the price climbs above `ceiling` a unit. */
const unitsBelow = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  wanted: number,
  ceiling: number,
): number => {
  const stock = market[portId][goodId]
  const pricing = pricingAt(portId, goodId)
  let units = 0
  while (
    units < wanted &&
    stock - units - 1 > 0 &&
    unitPrice(goodId, stock - units - 1, pricing) <= ceiling
  ) {
    units++
  }
  return units
}

type Call = {
  convoy: Convoy
  market: MarketState
  player: Player
  estate: Estate
  entry: ConvoyLogEntry
}

type Day = Omit<Call, 'entry'> & {
  /** The town the player is building, once there is one. */
  island?: Island | undefined
  /** Ducats the yard paid for her today: she is sold and leaves the player's fleet. */
  soldFor?: number
}

/** Unloads one good into the warehouse here, as far as it has room; undefined if nothing moved. */
const unloadAt = (
  cargo: ConvoyCargo,
  estate: Estate,
  portId: PortId,
  goodId: GoodId,
): { cargo: ConvoyCargo; estate: Estate; deal: ConvoyDeal } | undefined => {
  const warehouse = estate.warehouses[portId]
  const lot = cargo[goodId]
  if (!warehouse || !lot || lot.quantity === 0) return undefined
  const room = freeWarehouseSpace(warehouse, warehouseCapacityIn(estate, portId))
  const units = Math.min(room, lot.quantity)
  if (units === 0) return undefined
  const cost = units * lot.averageCost
  const { left, received } = transferLot(lot, warehouse[goodId], units)
  return {
    cargo: { ...cargo, [goodId]: left },
    estate: {
      ...estate,
      warehouses: {
        ...estate.warehouses,
        [portId]: { ...warehouse, [goodId]: received },
      },
    },
    deal: { goodId, units, ducats: Math.round(cost) },
  }
}

/** Loads one good from the warehouse here, as far as the hold has room. */
const loadAt = (
  cargo: ConvoyCargo,
  estate: Estate,
  portId: PortId,
  goodId: GoodId,
  hold: number,
): { cargo: ConvoyCargo; estate: Estate; deal: ConvoyDeal } | undefined => {
  const warehouse = estate.warehouses[portId]
  if (!warehouse) return undefined
  const stored = warehouse[goodId]
  const units = Math.min(stored.quantity, hold - convoyLoad(cargo))
  if (units <= 0) return undefined
  const cost = units * stored.averageCost
  const lot = cargo[goodId] ?? { quantity: 0, averageCost: 0 }
  const { left, received } = transferLot(stored, lot, units)
  return {
    cargo: { ...cargo, [goodId]: received },
    estate: {
      ...estate,
      warehouses: {
        ...estate.warehouses,
        [portId]: { ...warehouse, [goodId]: left },
      },
    },
    deal: { goodId, units, ducats: Math.round(cost) },
  }
}

type Purse = { cargo: ConvoyCargo; market: MarketState; gold: number }

/** Buys up to so many units, no dearer than `maxPrice` each with the captain's own share, as far as the gold goes. */
const buyUpTo = (
  { cargo, market, gold }: Purse,
  captain: ConvoyCaptain | undefined,
  portId: PortId,
  { good, maxPrice }: Purchase,
  wanted: number,
): Purse & { deal?: ConvoyDeal } => {
  const markup = (1 + (captain ? captainSkim(captain) : 0)) * (captain ? captainTrade(captain).buy : 1)
  const priceOf = (n: number): number => Math.ceil(quoteBuy(market, portId, good, n) * markup)
  let units = unitsBelow(market, portId, good, wanted, maxPrice / markup)
  while (units > 0 && priceOf(units) > gold) units--
  if (units === 0) return { cargo, market, gold }
  const cost = priceOf(units)
  const lot = cargo[good] ?? { quantity: 0, averageCost: 0 }
  return {
    cargo: { ...cargo, [good]: addToLot(lot, units, cost) },
    market: setStock(market, portId, good, market[portId][good] - units),
    gold: gold - cost,
    deal: { goodId: good, units, ducats: cost },
  }
}

/** The captain's business in port: sell what pays, then buy the port's good. */
const tradeAt = (
  convoy: Convoy,
  stop: RouteStop,
  market: MarketState,
  player: Player,
  estate: Estate,
  day: number,
  /** Sell at this margin instead of the route's; -1 sells everything at any price. */
  marginOverride?: number,
): Call => {
  const portId = stop.port
  const skim = convoy.captain ? captainSkim(convoy.captain) : 0
  const prices = convoy.captain ? captainTrade(convoy.captain) : { buy: 1, sell: 1 }
  const margin = marginOverride ?? convoy.route?.sellMargin ?? DEFAULT_SELL_MARGIN
  const hold = SHIP_TYPES[convoy.ship.type].hold
  let cargo: ConvoyCargo = { ...convoy.cargo }
  let nextEstate = estate
  const stored: ConvoyDeal[] = []
  const unloaded = stop.unload && unloadAt(cargo, nextEstate, portId, stop.unload)
  if (unloaded) {
    cargo = unloaded.cargo
    nextEstate = unloaded.estate
    stored.push(unloaded.deal)
  }
  const kept = new Set([...(stop.buys ?? []).map(({ good }) => good), stop.load, stop.unload])
  let nextMarket = market
  let gold = player.gold
  let profit = 0
  const sold: ConvoyDeal[] = []
  for (const goodId of GOOD_IDS) {
    const lot = cargo[goodId]
    if (!lot || lot.quantity === 0 || kept.has(goodId)) continue
    const floor = (lot.averageCost * (1 + margin)) / ((1 - skim) * prices.sell)
    const units = unitsAbove(nextMarket, portId, goodId, lot.quantity, floor)
    if (units === 0) continue
    const takings =
      quoteSell(nextMarket, portId, goodId, units) * (estate.perks?.takings ?? 1) * prices.sell
    const revenue = Math.floor(takings * (1 - skim))
    const gain = revenue - units * lot.averageCost
    const share = Math.max(0, Math.round(gain * CONVOY_PROFIT_SHARE))
    gold += revenue - share
    profit += gain - share
    nextMarket = setStock(nextMarket, portId, goodId, nextMarket[portId][goodId] + units)
    cargo = { ...cargo, [goodId]: removeFromLot(lot, units) }
    sold.push({ goodId, units, ducats: revenue - share })
  }
  const loadedDeals: ConvoyDeal[] = []
  const loaded = stop.load && loadAt(cargo, nextEstate, portId, stop.load, hold)
  if (loaded) {
    cargo = loaded.cargo
    nextEstate = loaded.estate
    loadedDeals.push(loaded.deal)
  }
  const bought: ConvoyDeal[] = []
  let note: ConvoyNote | undefined
  const buys = stop.buys ?? []
  for (const [index, buy] of buys.entries()) {
    // The room left is shared out among the goods still to buy, so one cheap good does not crowd out the rest.
    const room = Math.floor((hold - convoyLoad(cargo)) / (buys.length - index))
    const done = buyUpTo({ cargo, market: nextMarket, gold }, convoy.captain, portId, buy, room)
    if (!done.deal && room > 0 && gold < buy.maxPrice) note = 'no-gold'
    cargo = done.cargo
    nextMarket = done.market
    gold = done.gold
    if (done.deal) bought.push(done.deal)
  }
  return {
    convoy: { ...convoy, cargo, earned: convoy.earned + profit },
    market: nextMarket,
    player: { ...player, gold },
    estate: nextEstate,
    entry: {
      day,
      port: portId,
      sold,
      bought,
      profit,
      ...(stored.length > 0 && { stored }),
      ...(loadedDeals.length > 0 && { loaded: loadedDeals }),
      ...(note && { note }),
    },
  }
}

const withLog = (convoy: Convoy, entry: ConvoyLogEntry): Convoy => ({
  ...convoy,
  log: [...convoy.log, entry].slice(-CONVOY_LOG_LENGTH),
})

/**
 * Wages and upkeep; three days unpaid and the captain takes his men ashore.
 * At sea he sails on to the next port and walks off there: nobody leaves a
 * ship adrift with no one aboard to hire a new captain for her.
 */
const payConvoy = (
  convoy: Convoy,
  player: Player,
  day: number,
  perks?: EstatePerks,
): { convoy: Convoy; player: Player } => {
  const due = convoyDailyCost(convoy, perks)
  if (player.gold >= due) {
    return {
      convoy: { ...convoy, unpaid: 0, earned: convoy.earned - due },
      player: { ...player, gold: player.gold - due },
    }
  }
  if (!convoy.captain) return { convoy, player }
  const unpaid = convoy.unpaid + 1
  const atSea = !convoy.port || convoy.course !== undefined
  if (unpaid < CONVOY_UNPAID_DAYS || atSea) return { convoy: { ...convoy, unpaid }, player }
  const { captain: _gone, ...rest } = convoy
  const left = withLog({ ...rest, sailors: 0, unpaid: 0 }, quitEntry(day, convoy.port))
  return { convoy: left, player }
}

const quitEntry = (day: number, port: PortId | undefined): ConvoyLogEntry => ({
  day,
  ...(port && { port }),
  sold: [],
  bought: [],
  profit: 0,
  note: 'quit',
})

export type ConvoyRaid = {
  id: string
  pirate: NpcId
  outcome: 'escaped' | 'beat-pirates' | 'robbed'
}

export type ConvoysDay = {
  convoys: Convoys
  market: MarketState
  player: Player
  estate: Estate
  /** Ships whose captain walked off unpaid today. */
  quit: string[]
  /** Pirates who went after a convoy ship today, and how it ended. */
  raids: ConvoyRaid[]
  /** Ships the captains sold to a yard today on the player's order. */
  soldShips: SoldConvoyShip[]
  /** Ships whose captain was paid off today on the player's order. */
  dismissed: string[]
  /** Captains who rose a level today. */
  promoted: Promotion[]
  /** The island with what the ships brought it today. */
  island?: Island | undefined
  /** Ships that unloaded supplies on the island today. */
  deliveries: ConvoyDelivery[]
}

export type ConvoyDelivery = { id: string; name: string; given: readonly ConvoyDeal[] }

export type Promotion = { id: string; ship: string; captain: string; level: number }

/**
 * What the day taught her captain: a day at sea, the profit of his deals, a
 * pirate beaten off. At a new level he learns by his bent, asks a higher wage
 * from then on, and the log notes it.
 */
const schooled = (
  convoy: Convoy,
  before: Convoy,
  day: number,
  raided?: ConvoyRaid,
): { convoy: Convoy; promotion?: Promotion } => {
  const captain = convoy.captain
  if (!captain) return { convoy }
  const known = new Set(before.log)
  const profit = convoy.log
    .filter((entry) => entry.day === day && !known.has(entry))
    .reduce((sum, entry) => sum + Math.max(0, entry.profit), 0)
  const xp =
    (convoy.course ? FLEET_CAPTAIN_XP.seaDay : 0) +
    profitXp(profit) +
    (raided?.outcome === 'beat-pirates' ? FLEET_CAPTAIN_XP.beatPirates : 0)
  const next = seasoned(captain, xp)
  const level = fleetCaptainLevel(next)
  if (level === fleetCaptainLevel(captain)) return { convoy: { ...convoy, captain: next } }
  const entry: ConvoyLogEntry = {
    day,
    ...(convoy.port && !convoy.course && { port: convoy.port }),
    sold: [],
    bought: [],
    profit: 0,
    note: 'promoted',
    level,
  }
  return {
    convoy: withLog({ ...convoy, captain: next }, entry),
    promotion: { id: convoy.id, ship: convoy.name, captain: next.name, level },
  }
}

export type SoldConvoyShip = { id: string; name: string; port: PortId; ducats: number }

/** Carries out an order in the port it names: wait, pay off the crew, or sell up. */
const carryOut = (
  convoy: Convoy,
  order: ConvoyOrder,
  world: Omit<Day, 'convoy'>,
  day: number,
): Day & { cargoFor: number } => {
  const { order: _done, route: _route, supply: _supply, ...rest } = convoy
  const docked: Convoy = { ...rest, restDays: 0, next: 0 }
  if (order.kind === 'recall') {
    const entry = { day, port: order.port, sold: [], bought: [], profit: 0 }
    return { ...world, convoy: withLog(docked, { ...entry, note: 'recalled' }), cargoFor: 0 }
  }
  const { market, player, estate } = world
  const sale = tradeAt(docked, { port: order.port }, market, player, estate, day, -1)
  const cargoFor = sale.player.gold - world.player.gold
  if (order.kind === 'dismiss') {
    const { captain: _gone, ...ashore } = sale.convoy
    const entry = { ...sale.entry, note: 'dismissed' as const }
    return {
      ...world,
      market: sale.market,
      player: sale.player,
      estate: sale.estate,
      convoy: withLog({ ...ashore, sailors: 0, unpaid: 0 }, entry),
      cargoFor,
    }
  }
  const soldFor = tradeInValue(convoy.ship)
  return {
    ...world,
    market: sale.market,
    player: { ...sale.player, gold: sale.player.gold + soldFor },
    estate: sale.estate,
    convoy: sale.convoy,
    soldFor,
    cargoFor,
  }
}

/** Sails her a day toward a point; on arrival `arrive` takes over, her course done. */
const sailTo = (
  convoy: Convoy,
  goal: GeoPoint,
  same: Day,
  day: number,
  arrive: (there: Convoy) => Day,
): Day => {
  const course =
    convoy.course ??
    (() => {
      const path = findSeaPath(convoy.at, goal)
      return path && startCourse(path)
    })()
  if (!course) {
    return {
      ...same,
      convoy: withLog(convoy, { day, sold: [], bought: [], profit: 0, note: 'no-path' }),
    }
  }
  const sailed = sailCourse(course, convoySpeed(convoy, same.estate.perks))
  const { port: _left, ...atSea } = convoy
  if (!isCourseDone(sailed)) {
    return { ...same, convoy: { ...atSea, course: sailed, at: courseFix(sailed).at } }
  }
  const { course: _done, ...arrived } = atSea
  return arrive({ ...arrived, at: goal })
}

/** Sails her a day toward `port`; on arrival, or if she already lies there, `arrive` takes over. */
const sailToward = (
  convoy: Convoy,
  port: PortId,
  same: Day,
  day: number,
  arrive: (docked: Convoy) => Day,
): Day =>
  !convoy.course && convoy.port === port
    ? arrive(convoy)
    : sailTo(convoy, PORT_POSITIONS[port], same, day, (there) => arrive({ ...there, port }))

/** One ship's day under her captain: lie in port, trade, or sail on and arrive. */
const convoyDay = (
  convoy: Convoy,
  world: Omit<Day, 'convoy'>,
  day: number,
  /** Goods other ships already carry to the island. */
  coming: ConvoyCargo,
): Day => {
  const same: Day = { ...world, convoy }
  const { route, order, supply } = convoy
  if (!convoy.captain) return same
  if (order) {
    return sailToward(convoy, order.port, same, day, (docked) => {
      const { cargoFor: _cargo, ...done } = carryOut(docked, order, world, day)
      return done
    })
  }
  if (supply) return supplyDay(convoy, supply, world, day, coming)
  if (!route || route.stops.length < 2) return same
  if (convoy.restDays > 0) return { ...same, convoy: { ...convoy, restDays: convoy.restDays - 1 } }
  const stop = route.stops[convoy.next % route.stops.length]
  if (!stop) return same
  const call = (docked: Convoy): Day => {
    const mended = callInPort(docked, stop.port, world.player, day)
    const done = tradeAt(mended.convoy, stop, world.market, mended.player, world.estate, day)
    const next = (convoy.next + 1) % route.stops.length
    const { entry, ...rest } = done
    return {
      ...world,
      ...rest,
      convoy: withLog({ ...done.convoy, next, restDays: CONVOY_PORT_DAYS }, entry),
    }
  }
  // arrived: she trades the same day and lies a day to load
  return sailToward(convoy, stop.port, same, day, call)
}

/** On entering a port her captain pays its dues as any ship does, at the neutral rate, and sees to ship and crew. */
const callInPort = (
  docked: Convoy,
  portId: PortId,
  player: Player,
  day: number,
): { convoy: Convoy; player: Player } => {
  const cut = docked.captain ? captainCosts(docked.captain).dues : 1
  const dues = Math.min(
    Math.max(0, player.gold),
    Math.round(portDues(docked.ship.type, portId, {}) * cut),
  )
  return mendInPort(docked, { ...player, gold: player.gold - dues }, day)
}

/** Whole days she sails from a port to the island, or back. */
export const daysToIsland = (convoy: Convoy, portId: PortId, perks?: EstatePerks): number => {
  const miles = findSeaPath(PORT_POSITIONS[portId], ISLAND_POSITION)?.distance ?? 0
  return Math.max(1, Math.ceil(miles / Math.max(1, convoySpeed(convoy, perks))))
}

/** The dearest a captain pays for a good the island needs. */
const supplyPrice = (goodId: GoodId): number => Math.round(GOODS[goodId].basePrice * SUPPLY_PRICE_CAP)

/**
 * Loads what the island lacks: from the player's warehouse here first, then off the market.
 * What it has no use for is sold. Until there is enough for a trip she lies in port and nothing is bought.
 */
const loadSupplies = (
  convoy: Convoy,
  supply: SupplyRun,
  world: Omit<Day, 'convoy'> & { island: Island },
  day: number,
  coming: ConvoyCargo,
): Day => {
  const { port } = supply
  const { island } = world
  const { hold } = SHIP_TYPES[convoy.ship.type]
  const trip = daysToIsland(convoy, port, world.estate.perks)
  const wanted = suppliesWanted(island, trip, coming)
  const useful = new Set<GoodId>(['grain', ...wanted.map(({ goodId }) => goodId)])
  // a price of nothing buys nothing, but keeps the useful goods aboard from being sold
  const keep = [...useful].map((good) => ({ good, maxPrice: 0 }))
  const { market, player, estate } = world
  const sale = tradeAt(convoy, { port, buys: keep }, market, player, estate, day, -1)
  let purse: Purse = { cargo: sale.convoy.cargo, market: sale.market, gold: sale.player.gold }
  let nextEstate = sale.estate
  const loaded: ConvoyDeal[] = []
  const bought: ConvoyDeal[] = []
  const aboard: Partial<Record<GoodId, number>> = {}
  const lackingAboard = (goodId: GoodId, units: number): number => {
    const spare = (purse.cargo[goodId]?.quantity ?? 0) - (aboard[goodId] ?? 0)
    return Math.min(Math.max(0, units - Math.max(0, spare)), hold - convoyLoad(purse.cargo))
  }
  for (const { goodId, units } of wanted) {
    const stored = loadAt(
      purse.cargo,
      nextEstate,
      port,
      goodId,
      convoyLoad(purse.cargo) + lackingAboard(goodId, units),
    )
    if (stored) {
      purse = { ...purse, cargo: stored.cargo }
      nextEstate = stored.estate
      loaded.push(stored.deal)
    }
    if (tradedGoods(port).includes(goodId)) {
      const buy = { good: goodId, maxPrice: supplyPrice(goodId) }
      const { deal, ...rest } = buyUpTo(
        purse,
        convoy.captain,
        port,
        buy,
        lackingAboard(goodId, units),
      )
      purse = rest
      if (deal) bought.push(deal)
    }
    aboard[goodId] = (aboard[goodId] ?? 0) + units
  }
  if (!isWorthTheTrip(island, purse.cargo, hold, trip, coming)) return { ...world, convoy }
  const laden: Convoy = {
    ...sale.convoy,
    cargo: purse.cargo,
    supply: { port, leg: 'island' },
    restDays: CONVOY_PORT_DAYS,
  }
  return {
    ...world,
    market: purse.market,
    player: { ...sale.player, gold: purse.gold },
    estate: nextEstate,
    convoy: withLog(laden, {
      ...sale.entry,
      bought: merged(bought),
      ...(loaded.length > 0 && { loaded: merged(loaded) }),
    }),
  }
}

/** The same good taken in two goes is one line in the log. */
const merged = (deals: readonly ConvoyDeal[]): ConvoyDeal[] =>
  deals.reduce<ConvoyDeal[]>((sum, deal) => {
    const same = sum.find(({ goodId }) => goodId === deal.goodId)
    if (!same) return [...sum, deal]
    const both = {
      ...deal,
      units: same.units + deal.units,
      ducats: same.ducats + deal.ducats,
    }
    return sum.map((other) => (other === same ? both : other))
  }, [])

/** On the island: everything it lacks goes ashore, at the player's cost. */
const unloadOnIsland = (
  convoy: Convoy,
  supply: SupplyRun,
  world: Omit<Day, 'convoy'> & { island: Island },
  day: number,
): Day => {
  const delivered = deliver(world.island, convoy.cargo, day)
  const { cargo, given } = delivered
  const { village } = delivered.island
  const island =
    village && given.length > 0
      ? {
          ...delivered.island,
          village: withClueLeft(village, { day, kind: 'fleet', portId: supply.port }),
        }
      : delivered.island
  const cost = given.reduce((sum, { ducats }) => sum + ducats, 0)
  const next: Convoy = {
    ...convoy,
    cargo,
    supply: { ...supply, leg: 'port' },
    restDays: CONVOY_PORT_DAYS,
    earned: convoy.earned - cost,
  }
  const entry = { day, sold: [], bought: [], given, profit: -cost }
  return { ...world, island, convoy: withLog(next, entry) }
}

/** A day of the supply run: load in port, sail, unload on the island, sail back. */
const supplyDay = (
  convoy: Convoy,
  supply: SupplyRun,
  world: Omit<Day, 'convoy'>,
  day: number,
  coming: ConvoyCargo,
): Day => {
  const same: Day = { ...world, convoy }
  const { island } = world
  if (!island) return same
  if (convoy.restDays > 0) return { ...same, convoy: { ...convoy, restDays: convoy.restDays - 1 } }
  if (supply.leg === 'island')
    return sailTo(convoy, ISLAND_POSITION, same, day, (there) =>
      unloadOnIsland(there, supply, { ...world, island }, day),
    )
  if (!convoy.course && convoy.port === supply.port)
    return loadSupplies(convoy, supply, { ...world, island }, day, coming)
  return sailToward(convoy, supply.port, same, day, (docked) => ({
    ...world,
    ...callInPort(docked, supply.port, world.player, day),
  }))
}

/** What ships already bound for the island carry there, but for one of them if named. */
export const comingToIsland = (convoys: Convoys | undefined, id?: string): ConvoyCargo =>
  convoysOf(convoys)
    .filter((convoy) => convoy.id !== id && convoy.supply?.leg === 'island')
    .reduce<ConvoyCargo>((sum, { cargo }) => {
      const both = { ...sum }
      for (const goodId of GOOD_IDS) {
        const quantity = (sum[goodId]?.quantity ?? 0) + (cargo[goodId]?.quantity ?? 0)
        if (quantity > 0) both[goodId] = { quantity, averageCost: 0 }
      }
      return both
    }, {})

/**
 * In port the captain has a battered hull mended, if the purse can pay, and
 * signs on men to replace those lost.
 */
const mendInPort = (
  convoy: Convoy,
  player: Player,
  day: number,
): { convoy: Convoy; player: Player } => {
  let next = convoy
  let gold = player.gold
  const crew = convoyCrew(convoy.ship.type)
  if (next.sailors < crew) {
    const cost = (crew - next.sailors) * SAILOR_HIRE_COST
    if (gold >= cost) {
      gold -= cost
      next = { ...next, sailors: crew }
    }
  }
  const maxHull = SHIP_TYPES[convoy.ship.type].hull
  if (next.ship.hull < maxHull * CONVOY_REPAIR_BELOW) {
    const cost = repairCost(next.ship)
    if (gold >= cost) {
      gold -= cost
      next = withLog(
        { ...next, ship: { ...next.ship, hull: maxHull }, earned: next.earned - cost },
        {
          day,
          ...(next.port && { port: next.port }),
          sold: [],
          bought: [],
          profit: -cost,
          note: 'repaired',
        },
      )
    }
  }
  return { convoy: next, player: { ...player, gold } }
}

/** A day for every convoy: pay its people, then let each captain about his business. */
export const runConvoys = (
  convoys: Convoys | undefined,
  market: MarketState,
  player: Player,
  estate: Estate,
  day: number,
  fleet: Fleet = [],
  island?: Island,
): ConvoysDay => {
  let world: Omit<Day, 'convoy'> = { market, player, estate, island }
  // Pirates leave alone the ships of whoever keeps a harbour for them.
  const hunters = island?.village && endingOf(island.village)?.kind === 'pirate' ? [] : fleet
  let sailing = convoysOf(convoys)
  const deliveries: ConvoyDelivery[] = []
  const quit: string[] = []
  const raids: ConvoyRaid[] = []
  const soldShips: SoldConvoyShip[] = []
  const dismissed: string[] = []
  const promoted: Promotion[] = []
  const after = convoysOf(convoys).flatMap((convoy, index) => {
    const paid = payConvoy(convoy, world.player, day, world.estate.perks)
    if (convoy.captain && !paid.convoy.captain) quit.push(convoy.id)
    const coming = comingToIsland(sailing, convoy.id)
    const result = convoyDay(paid.convoy, { ...world, player: paid.player }, day, coming)
    const { convoy: done, soldFor, ...rest } = result
    world = rest
    sailing = replace(sailing, done)
    if (convoy.supply?.leg === 'island' && done.supply?.leg === 'port')
      deliveries.push({ id: convoy.id, name: convoy.name, given: done.log.at(-1)?.given ?? [] })
    if (soldFor !== undefined) {
      const port = done.port ?? 'lisbon'
      soldShips.push({ id: convoy.id, name: convoy.name, port, ducats: soldFor })
      return []
    }
    if (paid.convoy.captain && !done.captain) dismissed.push(convoy.id)
    const raided = raid(done, hunters, day, index)
    if (raided.raid) raids.push(raided.raid)
    const taught = schooled(raided.convoy, convoy, day, raided.raid)
    if (taught.promotion) promoted.push(taught.promotion)
    return [taught.convoy]
  })
  return { convoys: after, ...world, quit, raids, soldShips, dismissed, promoted, deliveries }
}

/** Her fighting weight, the same measure as the navies' and pirates': guns, men and timbers. */
export const convoyWeight = (convoy: Convoy): number =>
  Math.sqrt(convoy.ship.cannons * 4 + convoy.sailors / 2 + convoy.ship.hull / 4) *
  (convoy.captain ? captainFight(convoy.captain) : 1)

/** Chance she shows a pirate her heels: a fast ship gets away from a slow corsair. */
export const escapeChance = (convoy: Convoy, pirate: NpcId): number =>
  Math.min(
    0.8,
    Math.max(0.15, 0.5 + (convoySpeed(convoy) - NPCS[pirate].speed) / 100) +
      (convoy.captain ? captainEscape(convoy.captain) : 0),
  )

/** Chance she beats off a pirate who caught her. */
export const fightChance = (convoy: Convoy, pirate: NpcId | NpcShip): number => {
  const ours = convoyWeight(convoy)
  const ship = typeof pirate === 'string' ? { id: pirate, at: convoy.at, restDays: 0 } : pirate
  const theirs = pirateWeight(ship)
  return ours / (ours + theirs)
}

/**
 * A pirate in sight may go after a convoy ship at sea. She runs if she can;
 * caught, she fights. Beaten, she loses her cargo, men and timbers, never the ship.
 */
const raid = (
  convoy: Convoy,
  fleet: Fleet,
  day: number,
  index: number,
): { convoy: Convoy; raid?: ConvoyRaid } => {
  if (!convoy.course || !convoy.captain || day < (convoy.quietUntil ?? 0)) return { convoy }
  const random = createRng(day * 7537 + index * 104_651 + 59)
  const pirate = fleet.find(
    (ship) =>
      NPCS[ship.id].kind === 'pirate' &&
      !isGone(ship) &&
      ship.chase?.target !== 'player' &&
      ship.restDays === 0 &&
      distanceBetween(ship.at, convoy.at) <= RAID_SIGHT,
  )
  if (!pirate || random() >= RAID_CHANCE) return { convoy }
  const quiet = { ...convoy, quietUntil: day + RAID_QUIET_DAYS }
  const maxHull = SHIP_TYPES[convoy.ship.type].hull
  const lostValue = Math.round(
    GOOD_IDS.reduce(
      (sum, goodId) =>
        sum + (convoy.cargo[goodId]?.quantity ?? 0) * (convoy.cargo[goodId]?.averageCost ?? 0),
      0,
    ),
  )
  const entry = (outcome: ConvoyRaid['outcome']): ConvoyLogEntry => ({
    day,
    pirate: pirate.id,
    sold: [],
    bought: [],
    profit: outcome === 'robbed' ? -lostValue : 0,
    note: outcome,
  })
  const done = (next: Convoy, outcome: ConvoyRaid['outcome']) => ({
    convoy: withLog(next, entry(outcome)),
    raid: { id: convoy.id, pirate: pirate.id, outcome },
  })
  if (random() < escapeChance(convoy, pirate.id)) return done(quiet, 'escaped')
  if (random() < fightChance(convoy, pirate)) {
    const hull = Math.max(1, Math.round(convoy.ship.hull - maxHull * RAID_HULL_LOSS.won))
    return done({ ...quiet, ship: { ...convoy.ship, hull } }, 'beat-pirates')
  }
  const hull = Math.max(1, Math.round(convoy.ship.hull - maxHull * RAID_HULL_LOSS.lost))
  const lostMen = Math.min(convoy.sailors - 1, 1 + Math.floor(random() * 3))
  return done(
    {
      ...quiet,
      ship: { ...convoy.ship, hull },
      cargo: {},
      earned: convoy.earned - lostValue,
      sailors: convoy.sailors - Math.max(0, lostMen),
    },
    'robbed',
  )
}

/** Ducats she made over the last `days` days, from her log and her daily cost. */
export const recentProfit = (convoy: Convoy, today: number, days: number): number =>
  convoy.log
    .filter((entry) => entry.day > today - days)
    .reduce((sum, entry) => sum + entry.profit, 0)

export type ArmConvoyResult =
  | { ok: true; convoys: Convoys; player: Player }
  | { ok: false; error: ConvoyError }

/** Buys cannons for a convoy ship lying in this port, as many as her gun ports take. */
export const armConvoy = (
  convoys: Convoys | undefined,
  player: Player,
  id: string,
  portId: PortId,
  quantity: number,
  price: number,
): ArmConvoyResult => {
  const convoy = convoysOf(convoys).find((other) => other.id === id)
  if (!convoy || convoy.port !== portId || convoy.course)
    return { ok: false, error: 'no-ship-here' }
  if (convoy.ship.cannons + quantity > SHIP_TYPES[convoy.ship.type].gunPorts)
    return { ok: false, error: 'no-gun-ports' }
  const cost = price * quantity
  if (player.gold < cost) return { ok: false, error: 'not-enough-gold' }
  const armed = { ...convoy, ship: { ...convoy.ship, cannons: convoy.ship.cannons + quantity } }
  return {
    ok: true,
    convoys: replace(convoysOf(convoys), armed),
    player: { ...player, gold: player.gold - cost },
  }
}

/**
 * A plain name for a new convoy ship, one not on any stern of the player's yet;
 * the day picks where in the list to start, so fleets differ from game to game.
 */
export const freshShipName = (taken: readonly string[], day: number): string => {
  const start = Math.abs(Math.floor(day)) % SHIP_NAMES.length
  for (let step = 0; step < SHIP_NAMES.length; step++) {
    const name = SHIP_NAMES[(start + step) % SHIP_NAMES.length]
    if (name && !taken.includes(name)) return name
  }
  return `${SHIP_NAMES[start] ?? 'Фортуна'} ${taken.length + 1}`
}

/**
 * A ship an older game left at sea without a captain (he walked off unpaid
 * mid-voyage) is brought into the port she was bound for, or the nearest
 * open one, so the player can hire her a new captain in its tavern.
 */
export const withStrandedShipsInPort = (convoys: Convoys | undefined): Convoys | undefined => {
  if (!convoys?.some(isStranded)) return convoys
  return convoys.map((convoy) => {
    if (!isStranded(convoy)) return convoy
    const { course: _adrift, ...rest } = convoy
    const port = harbourFor(convoy)
    return { ...rest, port, at: PORT_POSITIONS[port] }
  })
}

const isStranded = (convoy: Convoy): boolean =>
  !convoy.captain && (!convoy.port || convoy.course !== undefined)

/** The port at the end of her course, if it ends in one, else the open port nearest her. */
const harbourFor = (convoy: Convoy): PortId => {
  const end = convoy.course?.path.points.at(-1)
  const bound = end && OPEN_PORT_IDS.find((id) => distanceBetween(end, PORT_POSITIONS[id]) < 1)
  if (bound) return bound
  let best: PortId = OPEN_PORT_IDS[0] ?? 'lisbon'
  for (const id of OPEN_PORT_IDS) {
    if (distanceBetween(convoy.at, PORT_POSITIONS[id]) < distanceBetween(convoy.at, PORT_POSITIONS[best]))
      best = id
  }
  return best
}

/** Convoy ships an older game named «Надія 2» after the flagship get a name of their own. */
export const withPlainShipNames = (
  convoys: Convoys | undefined,
  flagship: string,
): Convoys | undefined => {
  if (!convoys) return convoys
  const numbered = new RegExp(`^${flagship.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\d+$`)
  if (!convoys.some(({ name }) => numbered.test(name))) return convoys
  const taken = [flagship, ...convoys.map(({ name }) => name)]
  return convoys.map((convoy, index) => {
    if (!numbered.test(convoy.name)) return convoy
    const name = freshShipName(taken, convoy.since + index)
    taken.push(name)
    return { ...convoy, name }
  })
}
