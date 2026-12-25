import { FIRST_VOYAGES } from '../data/firstVoyages.ts'
import type { GoodId } from '../data/goods.ts'
import { isPortOpen, OPEN_PORT_IDS, PORT_IDS, tradedGoods, type PortId } from '../data/ports.ts'
import { buyCost, pricingAt, sellRevenue, type MarketState, type PortStocks } from './market.ts'
import { nearestPorts } from './passengers.ts'
import { createRng } from './rng.ts'
import {
  maxBuyable,
  quoteBuy,
  quoteSellAt,
  STANDARD_TERMS,
  type Player,
  type TradeTerms,
} from './trade.ts'

/** What a round of drinks for a table of sailors costs, in ducats. */
export const RUMOUR_PRICE = 25

/** How many tables of foreign sailors sit in a tavern on any day. */
export const SAILOR_TABLES = 2

export type RumourError = 'no-such-sailors' | 'already-known' | 'not-enough-gold'

/** One of the tables is always from among this many nearest ports: prices one can sail to now. */
export const NEAR_PORTS = 6

/**
 * Which ports' sailors drink in this tavern today, those from nearby first.
 * Fixed for the day and port, so reopening the tavern shows the same faces;
 * tomorrow brings others.
 */
export const sailorsIn = (portId: PortId, day: number): PortId[] => {
  const random = createRng(day * 7919 + PORT_IDS.indexOf(portId) * 104_729)
  const drawn = OPEN_PORT_IDS.filter((each) => each !== portId)
    .map((each) => ({ each, key: random() }))
    .sort((a, b) => a.key - b.key)
    .slice(0, SAILOR_TABLES)
    .map(({ each }) => each)
  // The opening day keeps its own tables: first voyages were tuned to them.
  const near = day === 1 ? [] : nearestPorts(portId, NEAR_PORTS)
  const neighbour = near[Math.floor(random() * near.length)]?.portId
  const tables = neighbour
    ? [neighbour, ...drawn.filter((each) => each !== neighbour)].slice(0, SAILOR_TABLES)
    : drawn
  // Leave the second draw alone unless it would duplicate the first table.
  const first = day === 1 ? FIRST_VOYAGES[portId] : undefined
  if (!first || !isPortOpen(first)) return tables
  const other = tables[1] === first ? tables[0] : tables[1]
  return other ? [first, other] : tables
}

/** One good worth carrying between two ports, at one-unit prices. */
export type TradeTip = { goodId: GoodId; buyAt: number; sellAt: number; margin: number }

/**
 * Goods that sell for more at `to` than they cost at `from`, best first.
 * Prices are for a single unit, after the selling spread.
 */
export const tradeTips = (
  from: { portId: PortId; stocks: PortStocks; terms?: TradeTerms },
  to: { portId: PortId; stocks: PortStocks; terms?: TradeTerms },
  limit = 3,
): TradeTip[] =>
  tradedGoods(from.portId)
    .filter((goodId) => from.stocks[goodId] >= 1)
    .map((goodId) => {
      const buyAt =
        buyCost(goodId, from.stocks[goodId], 1, pricingAt(from.portId, goodId)) *
        (1 - (from.terms ?? STANDARD_TERMS).buyDiscount)
      const sellAt =
        sellRevenue(goodId, to.stocks[goodId], 1, pricingAt(to.portId, goodId)) *
        (1 - (to.terms ?? STANDARD_TERMS).spread)
      return { goodId, buyAt, sellAt, margin: sellAt / buyAt - 1 }
    })
    .filter((tip) => tip.margin > 0)
    .sort((a, b) => b.margin - a.margin)
    .slice(0, limit)

export type FirstVoyageTip = {
  goodId: GoodId
  quantity: number
  cost: number
  revenue: number
  net: number
}

/** The round is already paid. Keep a cash reserve, but only charge the planned sailing days. */
export const firstVoyageTip = (
  market: MarketState,
  player: Player,
  from: { portId: PortId; terms: TradeTerms },
  to: { portId: PortId; stocks: PortStocks; terms: TradeTerms },
  expenses: number,
  reserve: number,
): FirstVoyageTip | undefined => {
  const buyer = { ...player, gold: player.gold - expenses - reserve }
  if (buyer.gold <= 0) return undefined
  let best: FirstVoyageTip | undefined
  for (const goodId of tradedGoods(from.portId)) {
    const quantity = maxBuyable(market, buyer, from.portId, goodId, from.terms)
    if (!quantity) continue
    const cost = quoteBuy(market, from.portId, goodId, quantity, from.terms)
    const revenue = quoteSellAt(to.stocks, to.portId, goodId, quantity, to.terms)
    const net = revenue - cost - expenses - RUMOUR_PRICE
    if (net > (best?.net ?? 0)) best = { goodId, quantity, cost, revenue, net }
  }
  return best
}
