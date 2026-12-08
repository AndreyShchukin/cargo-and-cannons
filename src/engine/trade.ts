import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { STARTING_GOLD, STARTING_HOLD_CAPACITY } from '../data/player.ts'
import type { PortId } from '../data/ports.ts'
import { buyCost, sellRevenue, setStock, type MarketState } from './market.ts'

/**
 * Share a port keeps when it buys from the player: it pays this much less than
 * it would charge, so buying and instantly selling back always loses money.
 */
export const TRADE_SPREAD = 0.05

export type CargoLot = {
  quantity: number
  /** Weighted average price paid per unit; 0 when the lot is empty. */
  averageCost: number
}

export type Cargo = Record<GoodId, CargoLot>

export type Player = {
  gold: number
  holdCapacity: number
  cargo: Cargo
}

export type TradeError =
  | 'invalid-quantity'
  | 'not-enough-gold'
  | 'not-enough-hold-space'
  | 'not-enough-stock'
  | 'not-enough-cargo'

export type TradeOrder = {
  market: MarketState
  player: Player
  portId: PortId
  goodId: GoodId
  quantity: number
}

export type TradeResult =
  | {
      ok: true
      market: MarketState
      player: Player
      /** Gold paid (buy) or received (sell). */
      total: number
      /** Sell only: revenue minus what the sold units cost the player. */
      profit: number
    }
  | { ok: false; error: TradeError }

const EMPTY_LOT: CargoLot = { quantity: 0, averageCost: 0 }

export const createPlayer = (): Player => {
  const entries = GOOD_IDS.map((goodId) => [goodId, EMPTY_LOT] as const)
  return {
    gold: STARTING_GOLD,
    holdCapacity: STARTING_HOLD_CAPACITY,
    cargo: Object.fromEntries(entries) as Cargo,
  }
}

export const cargoLoad = (player: Player): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + player.cargo[goodId].quantity, 0)

export const freeHoldSpace = (player: Player): number => player.holdCapacity - cargoLoad(player)

/** Whole units the port can sell: stock may be fractional after daily recovery. */
export const availableStock = (market: MarketState, portId: PortId, goodId: GoodId): number =>
  Math.floor(market[portId][goodId])

/** Gold the player pays for `quantity` units, rounded up to whole ducats. */
export const quoteBuy = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
): number => Math.ceil(buyCost(goodId, market[portId][goodId], quantity))

/** Gold the player receives for `quantity` units, after the spread, rounded down. */
export const quoteSell = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
): number => Math.floor(sellRevenue(goodId, market[portId][goodId], quantity) * (1 - TRADE_SPREAD))

const isValidQuantity = (quantity: number): boolean => Number.isInteger(quantity) && quantity > 0

/** Largest lot the player can buy right now, limited by gold, hold space and stock. */
export const maxBuyable = (
  market: MarketState,
  player: Player,
  portId: PortId,
  goodId: GoodId,
): number => {
  let low = 0
  let high = Math.min(freeHoldSpace(player), availableStock(market, portId, goodId))
  // Cost grows with quantity, so binary-search the largest affordable lot.
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (quoteBuy(market, portId, goodId, mid) <= player.gold) low = mid
    else high = mid - 1
  }
  return low
}

export const maxSellable = (player: Player, goodId: GoodId): number => player.cargo[goodId].quantity

const buyError = (order: TradeOrder, total: number): TradeError | undefined => {
  const { market, player, portId, goodId, quantity } = order
  if (!isValidQuantity(quantity)) return 'invalid-quantity'
  if (quantity > availableStock(market, portId, goodId)) return 'not-enough-stock'
  if (quantity > freeHoldSpace(player)) return 'not-enough-hold-space'
  if (total > player.gold) return 'not-enough-gold'
  return undefined
}

export const buy = (order: TradeOrder): TradeResult => {
  const { market, player, portId, goodId, quantity } = order
  const total = isValidQuantity(quantity) ? quoteBuy(market, portId, goodId, quantity) : 0
  const error = buyError(order, total)
  if (error) return { ok: false, error }

  const lot = player.cargo[goodId]
  const newQuantity = lot.quantity + quantity
  const newLot: CargoLot = {
    quantity: newQuantity,
    averageCost: (lot.averageCost * lot.quantity + total) / newQuantity,
  }
  return {
    ok: true,
    total,
    profit: 0,
    market: setStock(market, portId, goodId, market[portId][goodId] - quantity),
    player: { ...player, gold: player.gold - total, cargo: { ...player.cargo, [goodId]: newLot } },
  }
}

export const sell = (order: TradeOrder): TradeResult => {
  const { market, player, portId, goodId, quantity } = order
  if (!isValidQuantity(quantity)) return { ok: false, error: 'invalid-quantity' }
  const lot = player.cargo[goodId]
  if (quantity > lot.quantity) return { ok: false, error: 'not-enough-cargo' }

  const total = quoteSell(market, portId, goodId, quantity)
  const remaining = lot.quantity - quantity
  const newLot: CargoLot = remaining === 0 ? EMPTY_LOT : { ...lot, quantity: remaining }
  return {
    ok: true,
    total,
    profit: total - lot.averageCost * quantity,
    market: setStock(market, portId, goodId, market[portId][goodId] + quantity),
    player: { ...player, gold: player.gold + total, cargo: { ...player.cargo, [goodId]: newLot } },
  }
}
