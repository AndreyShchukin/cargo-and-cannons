import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { STARTING_GOLD, STARTING_HOLD_CAPACITY } from '../data/player.ts'
import type { PortId } from '../data/ports.ts'
import type { Errand } from './errands.ts'
import type { Passage } from './passengers.ts'
import { settlerCount, type Settlers } from './settlers.ts'
import {
  buyCost,
  pricingAt,
  sellRevenue,
  setStock,
  type MarketState,
  type PortStocks,
} from './market.ts'

/**
 * Share a port keeps when it buys from the player: it pays this much less than
 * it would charge, so buying and instantly selling back always loses money.
 */
export const TRADE_SPREAD = 0.05

/** The prices a player gets: a merchant aboard buys cheaper and loses less when selling. */
export type TradeTerms = {
  /** Share knocked off what the player pays. */
  buyDiscount: number
  /** Share the port keeps when it buys from the player. */
  spread: number
  /** Purchases under these terms are subject to confiscation. */
  smuggling?: true
  /**
   * How far each unit bought or sold moves the market's stock, 1 when absent:
   * a wholesaler's big orders shake the price less. Buying and selling move it
   * alike, so a round trip still loses.
   */
  impact?: number
}

/** How far one unit moves the stock under these terms. */
export const impactOf = (terms: TradeTerms | undefined): number => terms?.impact ?? 1

export const STANDARD_TERMS: TradeTerms = { buyDiscount: 0, spread: TRADE_SPREAD }

/**
 * However many bonuses stack up (merchant, friendship, skills), buying a lot and
 * selling it straight back in the same port loses at least this share.
 */
export const MIN_ROUND_TRIP_LOSS = 0.01

/**
 * Bonuses that would let a player buy and sell back at a profit are scaled down
 * together, so each still beats the standard terms but the round trip always
 * loses at least MIN_ROUND_TRIP_LOSS. Sale prices never exceed purchase prices
 * at the same stock, so this holds for any lot size.
 */
export const fairTerms = (terms: TradeTerms): TradeTerms => {
  const keep = 1 - MIN_ROUND_TRIP_LOSS
  const sellFactor = 1 - terms.spread
  const buyFactor = 1 - terms.buyDiscount
  if (sellFactor <= keep * buyFactor) return terms
  // Share t of every bonus such that (1 - s(t)) = keep × (1 - d(t)), from the standard terms.
  const spreadCut = TRADE_SPREAD - terms.spread
  const share = (keep - (1 - TRADE_SPREAD)) / (spreadCut + keep * terms.buyDiscount)
  return {
    ...terms,
    buyDiscount: terms.buyDiscount * share,
    spread: TRADE_SPREAD - spreadCut * share,
  }
}

export type CargoLot = {
  quantity: number
  /** Weighted average price paid per unit; 0 when the lot is empty. */
  averageCost: number
  /** Number bought from smugglers, including any brought from a warehouse. */
  smuggled?: number
}

export type Cargo = Record<GoodId, CargoLot>

export type Player = {
  gold: number
  holdCapacity: number
  cargo: Cargo
  /** Travellers aboard, one place in the hold each; none when absent. */
  passengers?: readonly Passage[]
  /** People on their way to a new home on the island. */
  settlers?: readonly Settlers[]
  /** Errands taken from magistrates; crown goods among them fill the hold. */
  errands?: readonly Errand[]
  /** Ids of errands taken lately, done or not, so none can be taken twice. */
  errandsTaken?: readonly string[]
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
  terms?: TradeTerms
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

export const EMPTY_LOT: CargoLot = { quantity: 0, averageCost: 0 }

/** Adds units bought (or made) for `totalCost` in all, keeping the average cost per unit. */
export const addToLot = (
  lot: CargoLot,
  quantity: number,
  totalCost: number,
  marked = 0,
): CargoLot => {
  const smuggled = (lot.smuggled ?? 0) + marked
  const newQuantity = lot.quantity + quantity
  if (newQuantity === 0) return EMPTY_LOT
  return {
    quantity: newQuantity,
    ...(smuggled > 0 && { smuggled }),
    averageCost: (lot.averageCost * lot.quantity + totalCost) / newQuantity,
  }
}

/** Marked units leave first, whether sold, transferred, seized or lost. */
export const removeFromLot = (lot: CargoLot, quantity: number): CargoLot => {
  const remaining = lot.quantity - quantity
  if (remaining === 0) return EMPTY_LOT
  const smuggled = (lot.smuggled ?? 0) - quantity
  return { quantity: remaining, averageCost: lot.averageCost, ...(smuggled > 0 && { smuggled }) }
}

/** Transfer the cost and provenance of exactly the units removed from the source. */
export const transferLot = (from: CargoLot, to: CargoLot, quantity: number) => ({
  left: removeFromLot(from, quantity),
  received: addToLot(to, quantity, from.averageCost * quantity, Math.min(quantity, from.smuggled ?? 0)),
})

export const emptyCargo = (): Cargo => {
  const entries = GOOD_IDS.map((goodId) => [goodId, EMPTY_LOT] as const)
  return Object.fromEntries(entries) as Cargo
}

export const createPlayer = (): Player => ({
  gold: STARTING_GOLD,
  holdCapacity: STARTING_HOLD_CAPACITY,
  cargo: emptyCargo(),
})

/** Units in a set of lots, all goods counted alike. */
export const totalUnits = (cargo: Cargo): number =>
  GOOD_IDS.reduce((sum, goodId) => sum + cargo[goodId].quantity, 0)

/** Everyone aboard, all groups together. */
export const passengerCount = (player: Player): number =>
  (player.passengers ?? []).reduce((sum, passage) => sum + passage.count, 0) +
  settlerCount(player.settlers)

/** Places taken in the hold: goods, and one for each traveller. */
export const cargoLoad = (player: Player): number =>
  totalUnits(player.cargo) +
  passengerCount(player) +
  (player.errands ?? []).reduce(
    (sum, errand) => sum + (errand.kind === 'cargo' ? errand.quantity : 0),
    0,
  )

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
  terms: TradeTerms = STANDARD_TERMS,
): number => Math.ceil(
    buyCost(goodId, market[portId][goodId], quantity, pricingAt(portId, goodId), impactOf(terms)) *
      (1 - terms.buyDiscount),
  )

/** Gold the player receives for `quantity` units, after the spread, rounded down. */
export const quoteSell = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
  terms: TradeTerms = STANDARD_TERMS,
): number => quoteSellAt(market[portId], portId, goodId, quantity, terms)

/** Quote a whole lot against either live stocks or the captain's last sighting. */
export const quoteSellAt = (
  stocks: PortStocks,
  portId: PortId,
  goodId: GoodId,
  quantity: number,
  terms: TradeTerms,
): number =>
  Math.floor(
    sellRevenue(goodId, stocks[goodId], quantity, pricingAt(portId, goodId), impactOf(terms)) *
      (1 - terms.spread),
  )

export const isValidQuantity = (quantity: number): boolean =>
  Number.isInteger(quantity) && quantity > 0

/** Largest lot the player can buy right now, limited by gold, hold space and stock. */
export const maxBuyable = (
  market: MarketState,
  player: Player,
  portId: PortId,
  goodId: GoodId,
  terms: TradeTerms = STANDARD_TERMS,
): number => {
  let low = 0
  let high = Math.min(freeHoldSpace(player), availableStock(market, portId, goodId))
  // Cost grows with quantity, so binary-search the largest affordable lot.
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (quoteBuy(market, portId, goodId, mid, terms) <= player.gold) low = mid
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
  const { market, player, portId, goodId, quantity, terms } = order
  const total = isValidQuantity(quantity) ? quoteBuy(market, portId, goodId, quantity, terms) : 0
  const error = buyError(order, total)
  if (error) return { ok: false, error }

  const newLot = addToLot(player.cargo[goodId], quantity, total, terms?.smuggling ? quantity : 0)
  return {
    ok: true,
    total,
    profit: 0,
    market: setStock(market, portId, goodId, market[portId][goodId] - quantity * impactOf(terms)),
    player: { ...player, gold: player.gold - total, cargo: { ...player.cargo, [goodId]: newLot } },
  }
}

export const sell = (order: TradeOrder): TradeResult => {
  const { market, player, portId, goodId, quantity, terms } = order
  if (!isValidQuantity(quantity)) return { ok: false, error: 'invalid-quantity' }
  const lot = player.cargo[goodId]
  if (quantity > lot.quantity) return { ok: false, error: 'not-enough-cargo' }

  const total = quoteSell(market, portId, goodId, quantity, terms)
  const newLot = removeFromLot(lot, quantity)
  return {
    ok: true,
    total,
    profit: total - lot.averageCost * quantity,
    market: setStock(market, portId, goodId, market[portId][goodId] + quantity * impactOf(terms)),
    player: { ...player, gold: player.gold + total, cargo: { ...player.cargo, [goodId]: newLot } },
  }
}
