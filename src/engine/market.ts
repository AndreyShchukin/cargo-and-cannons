import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import {
  PORT_IDS,
  marketDepth,
  pricingAt,
  targetStock,
  type PortId,
  type Pricing,
} from '../data/ports.ts'
import type { Rng } from './rng.ts'

/** Price sensitivity k in P = P_base × (S_ref / S) ^ k. */
export const PRICE_SENSITIVITY = 0.65
export const MIN_PRICE_FACTOR = 0.3
export const MAX_PRICE_FACTOR = 3
/** Share of the gap to the target stock that closes each day, drawn per good per day. */
export const MIN_DAILY_RECOVERY = 0.04
export const MAX_DAILY_RECOVERY = 0.08

export type PortStocks = Record<GoodId, number>
export type MarketState = Record<PortId, PortStocks>

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/** Plain pricing: a market of depth 1, the good at home. For tests and sums. */
export const PLAIN_PRICING: Pricing = { depth: 1, markup: 1 }

/**
 * Unit price for a good at a given stock level, clamped to 0.3–3 × base, times
 * the markup for a good far from home. A market of depth 2 (see `marketDepth`)
 * needs twice the stock for the same price. Get the pricing from `pricingAt`.
 */
export const unitPrice = (goodId: GoodId, stock: number, pricing: Pricing): number => {
  const { basePrice, referenceStock } = GOODS[goodId]
  if (stock <= 0) return basePrice * MAX_PRICE_FACTOR * pricing.markup
  const factor = ((referenceStock * pricing.depth) / stock) ** PRICE_SENSITIVITY
  return basePrice * clamp(factor, MIN_PRICE_FACTOR, MAX_PRICE_FACTOR) * pricing.markup
}

/**
 * Total cost of buying `quantity` units: each unit is priced at the stock
 * left after the previous one, so big lots eat their own margin.
 */
export const buyCost = (
  goodId: GoodId,
  stock: number,
  quantity: number,
  pricing: Pricing,
  /** How far each unit moves the stock: under 1, a big order shakes the price less. */
  step = 1,
): number => {
  let total = 0
  for (let i = 1; i <= quantity; i++) total += unitPrice(goodId, stock - i * step, pricing)
  return total
}

/** Total revenue from selling `quantity` units into a market holding `stock`. */
export const sellRevenue = (
  goodId: GoodId,
  stock: number,
  quantity: number,
  pricing: Pricing,
  step = 1,
): number => {
  let total = 0
  for (let i = 1; i <= quantity; i++) total += unitPrice(goodId, stock + i * step, pricing)
  return total
}

/** The port's pricing and depth, for the price functions above. */
export { marketDepth, pricingAt }

export const createMarket = (): MarketState => {
  const portStocks = (portId: PortId): PortStocks => {
    const entries = GOOD_IDS.map((goodId) => [goodId, targetStock(portId, goodId)] as const)
    return Object.fromEntries(entries) as PortStocks
  }
  const entries = PORT_IDS.map((portId) => [portId, portStocks(portId)] as const)
  return Object.fromEntries(entries) as MarketState
}

/** Where each stock drifts to today; towns that grew or starve move it. */
export type TargetOf = (portId: PortId, goodId: GoodId) => number

/** One day passes: every stock moves 4–8% of the way back to its target. */
export const advanceMarketDay = (
  market: MarketState,
  rng: Rng,
  targetOf: TargetOf = targetStock,
): MarketState => {
  const recoverPort = (portId: PortId): PortStocks => {
    const stocks = market[portId]
    const entries = GOOD_IDS.map((goodId) => {
      const rate = MIN_DAILY_RECOVERY + rng() * (MAX_DAILY_RECOVERY - MIN_DAILY_RECOVERY)
      const stock = stocks[goodId]
      return [goodId, stock + (targetOf(portId, goodId) - stock) * rate] as const
    })
    return Object.fromEntries(entries) as PortStocks
  }
  const entries = PORT_IDS.map((portId) => [portId, recoverPort(portId)] as const)
  return Object.fromEntries(entries) as MarketState
}

export const setStock = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  stock: number,
): MarketState => ({
  ...market,
  [portId]: { ...market[portId], [goodId]: Math.max(0, stock) },
})
