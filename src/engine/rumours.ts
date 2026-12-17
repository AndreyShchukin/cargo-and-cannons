import type { GoodId } from '../data/goods.ts'
import { OPEN_PORT_IDS, PORT_IDS, tradedGoods, type PortId } from '../data/ports.ts'
import { buyCost, pricingAt, sellRevenue, type PortStocks } from './market.ts'
import { createRng } from './rng.ts'
import { STANDARD_TERMS, type TradeTerms } from './trade.ts'

/** What a round of drinks for a table of sailors costs, in ducats. */
export const RUMOUR_PRICE = 25

/** How many tables of foreign sailors sit in a tavern on any day. */
export const SAILOR_TABLES = 2

export type RumourError = 'no-such-sailors' | 'already-known' | 'not-enough-gold'

/**
 * Which ports' sailors drink in this tavern today. Fixed for the day and
 * port, so reopening the tavern shows the same faces; tomorrow brings others.
 */
export const sailorsIn = (portId: PortId, day: number): PortId[] => {
  const random = createRng(day * 7919 + PORT_IDS.indexOf(portId) * 104_729)
  return OPEN_PORT_IDS.filter((each) => each !== portId)
    .map((each) => ({ each, key: random() }))
    .sort((a, b) => a.key - b.key)
    .slice(0, SAILOR_TABLES)
    .map(({ each }) => each)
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
