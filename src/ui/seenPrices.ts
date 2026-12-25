import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { buyCost, pricingAt } from '../engine/market.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'

export type SeenPrices = { price: (goodId: GoodId) => number; note: string }

/** What the player knows of a port's prices: today's when docked there, else his last look. */
export const seenPrices = (game: GameState, portId: PortId): SeenPrices | undefined => {
  const isHere = game.location.kind === 'port' && game.location.portId === portId
  const sighting = game.seenMarkets[portId]
  const stocks = isHere ? game.market[portId] : sighting?.stocks
  if (!stocks) return undefined
  const daysAgo = isHere || !sighting ? 0 : game.day - sighting.day
  return {
    price: (goodId) => Math.round(buyCost(goodId, stocks[goodId], 1, pricingAt(portId, goodId))),
    note: isHere
      ? 'ціни сьогоднішні'
      : daysAgo === 0
        ? 'ціни бачив сьогодні'
        : `ціни бачив ${formatDays(daysAgo)} тому`,
  }
}
