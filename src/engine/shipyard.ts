import { PORT_IDS, type PortId } from '../data/ports.ts'
import {
  BUILD_DAYS,
  CANNON_BUYBACK_SHARE,
  CANNON_PRICE,
  DAILY_UPKEEP_SHARE,
  FULL_REPAIR_SHARE,
  ORDER_DEPOSIT_SHARE,
  SHIP_TYPES,
  SHIPYARD_TYPES,
  STARTING_SHIP_TYPE,
  TRADE_IN_SHARE,
  YARD_STOCK,
  type ShipTypeId,
} from '../data/ships.ts'
import { holdFactorOf, type Career } from './career.ts'
import { randomInt, type Rng } from './rng.ts'
import { cargoLoad, type Player } from './trade.ts'

/** The ship the player sails: her type, what is left of her hull, and the cannons in her gun ports. */
export type OwnedShip = {
  type: ShipTypeId
  hull: number
  cannons: number
  /** The Kraken broke a mast: she sails slowly until the next port steps a new one. */
  brokenMast?: true
}

/** A yard's ships ready for sale (never two of a kind), and the day it launches the next ones. */
export type Yard = { stock: readonly ShipTypeId[]; restockDay: number }

export type Yards = Record<PortId, Yard>

/** A ship being built for the player: where, which, when she is ready, and what is already paid. */
export type ShipOrder = { portId: PortId; type: ShipTypeId; readyDay: number; paid: number }

export const createShip = (type: ShipTypeId = STARTING_SHIP_TYPE): OwnedShip => ({
  type,
  hull: SHIP_TYPES[type].hull,
  cannons: 0,
})

const launch = (portId: PortId, day: number, rng: Rng): Yard => {
  const types: readonly ShipTypeId[] = SHIPYARD_TYPES[portId]
  const count = Math.min(types.length, randomInt(rng, YARD_STOCK.min, YARD_STOCK.max))
  const shuffled = types
    .map((type) => ({ type, key: rng() }))
    .sort((a, b) => a.key - b.key)
    .map(({ type }) => type)
  const stock = shuffled.slice(0, count)
  return {
    stock,
    restockDay: day + randomInt(rng, YARD_STOCK.restockMinDays, YARD_STOCK.restockMaxDays),
  }
}

export const createYards = (day: number, rng: Rng): Yards =>
  Object.fromEntries(PORT_IDS.map((portId) => [portId, launch(portId, day, rng)])) as Yards

/** A day passes at every yard: those due launch a fresh set of ships. */
export const advanceYards = (yards: Yards, day: number, rng: Rng): Yards =>
  Object.fromEntries(
    PORT_IDS.map((portId) => {
      const yard = yards[portId]
      return [portId, day >= yard.restockDay ? launch(portId, day, rng) : yard]
    }),
  ) as Yards

/** What a yard pays for the player's ship: half her price, less for a battered hull. */
export const tradeInValue = (ship: OwnedShip): number => {
  const type = SHIP_TYPES[ship.type]
  return Math.round(type.price * TRADE_IN_SHARE * (ship.hull / type.hull))
}

/** Days a yard takes to build a ship to order. */
export const buildDays = (type: ShipTypeId): number =>
  Math.min(
    BUILD_DAYS.max,
    BUILD_DAYS.base + Math.round(SHIP_TYPES[type].price / BUILD_DAYS.ducatsPerDay),
  )

export const orderDeposit = (type: ShipTypeId): number =>
  Math.round(SHIP_TYPES[type].price * ORDER_DEPOSIT_SHARE)

export type ShipDeal = {
  /** Ducats the player pays now: price (or what is left of it) less the trade-in. Below zero, the player is paid. */
  due: number
  tradeIn: number
  /** Cannons moved into the new ship's gun ports. */
  cannonsKept: number
  /** Cannons that do not fit, bought back by the yard, and what it pays for them. */
  cannonsSold: number
  cannonRefund: number
}

/** The sums of swapping the player's ship for a new one. */
export const shipDeal = (ship: OwnedShip, type: ShipTypeId, alreadyPaid = 0): ShipDeal => {
  const tradeIn = tradeInValue(ship)
  const cannonsKept = Math.min(ship.cannons, SHIP_TYPES[type].gunPorts)
  const cannonsSold = ship.cannons - cannonsKept
  const cannonRefund = Math.round(cannonsSold * CANNON_PRICE * CANNON_BUYBACK_SHARE)
  const due = SHIP_TYPES[type].price - alreadyPaid - tradeIn - cannonRefund
  return { due, tradeIn, cannonsKept, cannonsSold, cannonRefund }
}

export type ShipyardError =
  | 'not-sold-here'
  | 'not-in-stock'
  | 'cargo-does-not-fit'
  | 'not-enough-gold'
  | 'order-pending'
  | 'no-order-here'
  | 'not-ready'

/** The same effective limit for the yard's preview, exchange and fitted ship. */
export const holdFor = (career: Career | undefined, type: ShipTypeId): number =>
  Math.round(SHIP_TYPES[type].hold * (career ? holdFactorOf(career) : 1))

type Swap = { player: Player; ship: OwnedShip }

type SwapResult = { ok: true; deal: ShipDeal } & Swap

const swapShip = (
  player: Player,
  ship: OwnedShip,
  type: ShipTypeId,
  alreadyPaid: number,
  career: Career | undefined,
): SwapResult | { ok: false; error: ShipyardError } => {
  const spec = SHIP_TYPES[type]
  const holdCapacity = holdFor(career, type)
  if (cargoLoad(player) > holdCapacity) return { ok: false, error: 'cargo-does-not-fit' }
  const deal = shipDeal(ship, type, alreadyPaid)
  if (player.gold < deal.due) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    deal,
    player: { ...player, gold: player.gold - deal.due, holdCapacity },
    ship: { type, hull: spec.hull, cannons: deal.cannonsKept },
  }
}

export type BuyShipOrder = Swap & { career?: Career; yard: Yard; portId: PortId; type: ShipTypeId }

export type BuyShipResult =
  | ({ ok: true; yard: Yard; deal: ShipDeal } & Swap)
  | { ok: false; error: ShipyardError }

/** Buys a ship the yard has ready, trading in the old one. */
export const buyReadyShip = ({ player, ship, yard, type, career }: BuyShipOrder): BuyShipResult => {
  const index = yard.stock.indexOf(type)
  if (index < 0) return { ok: false, error: 'not-in-stock' }
  const swapped = swapShip(player, ship, type, 0, career)
  if (!swapped.ok) return swapped
  return { ...swapped, yard: { ...yard, stock: yard.stock.filter((_, i) => i !== index) } }
}

export type PlaceOrderInput = {
  player: Player
  order: ShipOrder | undefined
  portId: PortId
  type: ShipTypeId
  day: number
}

export type PlaceOrderResult =
  | { ok: true; player: Player; order: ShipOrder }
  | { ok: false; error: ShipyardError }

/** Orders a ship from this yard: the deposit now, the ship in `buildDays`. One order at a time. */
export const placeOrder = ({
  player,
  order,
  portId,
  type,
  day,
}: PlaceOrderInput): PlaceOrderResult => {
  if (order) return { ok: false, error: 'order-pending' }
  const types: readonly ShipTypeId[] = SHIPYARD_TYPES[portId]
  if (!types.includes(type)) return { ok: false, error: 'not-sold-here' }
  const deposit = orderDeposit(type)
  if (player.gold < deposit) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - deposit },
    order: { portId, type, readyDay: day + buildDays(type), paid: deposit },
  }
}

export type CollectOrderInput = Swap & { career?: Career; order: ShipOrder | undefined; portId: PortId; day: number }

export type CollectOrderResult =
  | ({ ok: true; deal: ShipDeal } & Swap)
  | { ok: false; error: ShipyardError }

/** Takes an ordered ship in the port that built her, paying the rest less the trade-in. */
export const collectOrder = ({
  player,
  ship,
  career,
  order,
  portId,
  day,
}: CollectOrderInput): CollectOrderResult => {
  if (!order || order.portId !== portId) return { ok: false, error: 'no-order-here' }
  if (day < order.readyDay) return { ok: false, error: 'not-ready' }
  return swapShip(player, ship, order.type, order.paid, career)
}

export type CannonError =
  | 'invalid-quantity'
  | 'no-free-gun-ports'
  | 'not-enough-cannons'
  | 'not-enough-gold'

export type CannonResult =
  | { ok: true; player: Player; ship: OwnedShip }
  | { ok: false; error: CannonError }

const isCount = (quantity: number): boolean => Number.isInteger(quantity) && quantity > 0

/** Buys cannons into the ship's empty gun ports; they never take hold space. */
export const buyCannons = (
  player: Player,
  ship: OwnedShip,
  quantity: number,
  price: number = CANNON_PRICE,
): CannonResult => {
  if (!isCount(quantity)) return { ok: false, error: 'invalid-quantity' }
  if (ship.cannons + quantity > SHIP_TYPES[ship.type].gunPorts)
    return { ok: false, error: 'no-free-gun-ports' }
  const cost = quantity * price
  if (player.gold < cost) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - cost },
    ship: { ...ship, cannons: ship.cannons + quantity },
  }
}

/** Sells cannons back to the yard at half price. */
export const sellCannons = (player: Player, ship: OwnedShip, quantity: number): CannonResult => {
  if (!isCount(quantity)) return { ok: false, error: 'invalid-quantity' }
  if (quantity > ship.cannons) return { ok: false, error: 'not-enough-cannons' }
  const refund = Math.round(quantity * CANNON_PRICE * CANNON_BUYBACK_SHARE)
  return {
    ok: true,
    player: { ...player, gold: player.gold + refund },
    ship: { ...ship, cannons: ship.cannons - quantity },
  }
}

/** Ducats to mend one point of hull: bigger, dearer ships cost more to repair. */
/** A hull point mended at the yard; `factor` is what a shipwright's captain still pays of it. */
export const repairCostPerPoint = (type: ShipTypeId, factor = 1): number =>
  ((SHIP_TYPES[type].price * FULL_REPAIR_SHARE) / SHIP_TYPES[type].hull) * factor

export const repairCost = (ship: OwnedShip, factor = 1): number =>
  Math.ceil((SHIP_TYPES[ship.type].hull - ship.hull) * repairCostPerPoint(ship.type, factor))

export type RepairError = 'hull-sound' | 'not-enough-gold'

export type RepairResult =
  | { ok: true; player: Player; ship: OwnedShip; points: number; cost: number }
  | { ok: false; error: RepairError }

/** Mends the hull, all of it, up to `most` points, or as much as the player can pay for. */
export const repairShip = (
  player: Player,
  ship: OwnedShip,
  factor = 1,
  most = Infinity,
): RepairResult => {
  const missing = SHIP_TYPES[ship.type].hull - ship.hull
  if (missing <= 0) return { ok: false, error: 'hull-sound' }
  const perPoint = repairCostPerPoint(ship.type, factor)
  const points = Math.min(missing, Math.floor(most), Math.floor(player.gold / perPoint))
  if (!(points > 0)) return { ok: false, error: 'not-enough-gold' }
  const cost = points === missing ? repairCost(ship, factor) : Math.ceil(points * perPoint)
  return {
    ok: true,
    player: { ...player, gold: player.gold - cost },
    ship: { ...ship, hull: ship.hull + points },
    points,
    cost,
  }
}

export const dailyUpkeep = (type: ShipTypeId, factor = 1): number =>
  Math.round(SHIP_TYPES[type].price * DAILY_UPKEEP_SHARE * factor)

/**
 * A day's upkeep is paid from the purse. When the purse cannot cover it,
 * the ship goes untended and her hull wears by a point.
 */
export const payUpkeep = (player: Player, ship: OwnedShip, factor = 1): Swap => {
  const due = dailyUpkeep(ship.type, factor)
  if (player.gold >= due) return { player: { ...player, gold: player.gold - due }, ship }
  return { player: { ...player, gold: 0 }, ship: { ...ship, hull: Math.max(1, ship.hull - 1) } }
}
