import { PORT_IDS, type PortId } from '../data/ports.ts'
import {
  BUILD_DAYS,
  CANNON_BUYBACK_SHARE,
  CANNON_PRICE,
  ORDER_DEPOSIT_SHARE,
  SHIP_TYPES,
  SHIPYARD_TYPES,
  STARTING_SHIP_TYPE,
  TRADE_IN_SHARE,
  YARD_STOCK,
  type ShipTypeId,
} from '../data/ships.ts'
import { randomInt, type Rng } from './rng.ts'
import { cargoLoad, type Player } from './trade.ts'

/** The ship the player sails: her type, what is left of her hull, and the cannons in her gun ports. */
export type OwnedShip = { type: ShipTypeId; hull: number; cannons: number }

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

type Swap = { player: Player; ship: OwnedShip }

type SwapResult = { ok: true; deal: ShipDeal } & Swap

const swapShip = (
  player: Player,
  ship: OwnedShip,
  type: ShipTypeId,
  alreadyPaid: number,
): SwapResult | { ok: false; error: ShipyardError } => {
  const spec = SHIP_TYPES[type]
  if (cargoLoad(player) > spec.hold) return { ok: false, error: 'cargo-does-not-fit' }
  const deal = shipDeal(ship, type, alreadyPaid)
  if (player.gold < deal.due) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    deal,
    player: { ...player, gold: player.gold - deal.due, holdCapacity: spec.hold },
    ship: { type, hull: spec.hull, cannons: deal.cannonsKept },
  }
}

export type BuyShipOrder = Swap & { yard: Yard; portId: PortId; type: ShipTypeId }

export type BuyShipResult =
  | ({ ok: true; yard: Yard; deal: ShipDeal } & Swap)
  | { ok: false; error: ShipyardError }

/** Buys a ship the yard has ready, trading in the old one. */
export const buyReadyShip = ({ player, ship, yard, type }: BuyShipOrder): BuyShipResult => {
  const index = yard.stock.indexOf(type)
  if (index < 0) return { ok: false, error: 'not-in-stock' }
  const swapped = swapShip(player, ship, type, 0)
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

export type CollectOrderInput = Swap & { order: ShipOrder | undefined; portId: PortId; day: number }

export type CollectOrderResult =
  | ({ ok: true; deal: ShipDeal } & Swap)
  | { ok: false; error: ShipyardError }

/** Takes an ordered ship in the port that built her, paying the rest less the trade-in. */
export const collectOrder = ({
  player,
  ship,
  order,
  portId,
  day,
}: CollectOrderInput): CollectOrderResult => {
  if (!order || order.portId !== portId) return { ok: false, error: 'no-order-here' }
  if (day < order.readyDay) return { ok: false, error: 'not-ready' }
  return swapShip(player, ship, order.type, order.paid)
}
