import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import type { MarketState } from './market.ts'
import {
  addToLot,
  availableStock,
  buy,
  isValidQuantity,
  quoteBuy,
  quoteSell,
  sell,
  STANDARD_TERMS,
  totalUnits,
  type Cargo,
  type Player,
  type TradeError,
  type TradeTerms,
} from './trade.ts'

/** Share of a deal the porters take for carrying goods between the market and the warehouse. */
export const PORTERAGE_SHARE = 0.03

/** Porters never work for less than a ducat. */
export const porterage = (dealTotal: number): number =>
  Math.max(1, Math.ceil(dealTotal * PORTERAGE_SHARE))

export type DepotError =
  | Exclude<TradeError, 'not-enough-hold-space' | 'not-enough-cargo'>
  | 'no-warehouse'
  | 'not-enough-warehouse-space'
  | 'not-enough-stored'

/** A deal at the market that goes straight to or from the player's warehouse in this port. */
export type DepotOrder = {
  market: MarketState
  player: Player
  warehouse: Cargo
  /** Units the warehouse holds in all. */
  capacity: number
  portId: PortId
  goodId: GoodId
  quantity: number
  terms?: TradeTerms
}

export type DepotResult =
  | {
      ok: true
      market: MarketState
      player: Player
      warehouse: Cargo
      /** Gold paid (buy) or received (sell), porters included. */
      total: number
      /** Porters' share inside `total`. */
      fee: number
      /** Sell only: what the player got minus what the sold units cost. */
      profit: number
    }
  | { ok: false; error: DepotError }

/** The warehouse dressed up as a hold, so the ordinary market deals work on it. */
const asHold = (gold: number, warehouse: Cargo, capacity: number): Player => ({
  gold,
  holdCapacity: capacity,
  cargo: warehouse,
})

const depotError = (error: TradeError): DepotError => {
  if (error === 'not-enough-hold-space') return 'not-enough-warehouse-space'
  if (error === 'not-enough-cargo') return 'not-enough-stored'
  return error
}

/** Gold for buying `quantity` units into the warehouse, porters included. */
export const quoteBuyToDepot = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
  terms: TradeTerms = STANDARD_TERMS,
): number => {
  const goods = quoteBuy(market, portId, goodId, quantity, terms)
  return goods + porterage(goods)
}

/** Gold for selling `quantity` units from the warehouse, after the porters are paid. */
export const quoteSellFromDepot = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
  terms: TradeTerms = STANDARD_TERMS,
): number => {
  const goods = quoteSell(market, portId, goodId, quantity, terms)
  return Math.max(0, goods - porterage(goods))
}

/** Largest lot that can go into the warehouse now: gold, free space and stock all limit it. */
export const maxBuyableToDepot = (order: Omit<DepotOrder, 'quantity'>): number => {
  const { market, player, warehouse, capacity, portId, goodId, terms } = order
  let low = 0
  let high = Math.min(
    Math.max(0, capacity - totalUnits(warehouse)),
    availableStock(market, portId, goodId),
  )
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (quoteBuyToDepot(market, portId, goodId, mid, terms) <= player.gold) low = mid
    else high = mid - 1
  }
  return low
}

/** Buys at the market and has the porters carry it into the warehouse, bypassing the hold. */
export const buyToDepot = (order: DepotOrder): DepotResult => {
  const { market, player, warehouse, capacity, portId, goodId, quantity } = order
  const terms = order.terms ?? STANDARD_TERMS
  if (!isValidQuantity(quantity)) return { ok: false, error: 'invalid-quantity' }
  const fee = porterage(quoteBuy(market, portId, goodId, quantity, terms))
  const result = buy({
    market,
    player: asHold(player.gold - fee, warehouse, capacity),
    portId,
    goodId,
    quantity,
    terms,
  })
  if (!result.ok) return { ok: false, error: depotError(result.error) }
  const total = result.total + fee
  return {
    ok: true,
    market: result.market,
    player: { ...player, gold: player.gold - total },
    // The porters' pay is part of what the goods cost.
    warehouse: {
      ...warehouse,
      [goodId]: addToLot(warehouse[goodId], quantity, total, terms.smuggling ? quantity : 0),
    },
    total,
    fee,
    profit: 0,
  }
}

/** Has the porters carry goods from the warehouse to the market and sells them there. */
export const sellFromDepot = (order: DepotOrder): DepotResult => {
  const { market, player, warehouse, capacity, portId, goodId, quantity } = order
  const terms = order.terms ?? STANDARD_TERMS
  const result = sell({
    market,
    player: asHold(player.gold, warehouse, capacity),
    portId,
    goodId,
    quantity,
    terms,
  })
  if (!result.ok) return { ok: false, error: depotError(result.error) }
  const fee = Math.min(result.total, porterage(result.total))
  const total = result.total - fee
  return {
    ok: true,
    market: result.market,
    player: { ...player, gold: player.gold + total },
    warehouse: result.player.cargo,
    total,
    fee,
    profit: result.profit - fee,
  }
}
