import { GOODS, type GoodId } from '../../data/goods.ts'
import { MARKET_SCALE, PORTS, type PortId } from '../../data/ports.ts'
import {
  maxBuyableToDepot,
  quoteBuyToDepot,
  quoteSellFromDepot,
} from '../../engine/depot.ts'
import { buyCost, pricingAt, sellRevenue } from '../../engine/market.ts'
import { warehouseCapacityIn, warehouseIn } from '../../engine/production.ts'
import { supplyLevel, supplyRatio, townSize, type SupplyLevel } from '../../engine/towns.ts'
import {
  maxBuyable,
  maxSellable,
  quoteBuy,
  quoteSell,
  type CargoLot,
  type TradeTerms,
} from '../../engine/trade.ts'
import { termsIn, type GameState } from '../../state/game.ts'
import type { TradeVia } from '../marketTrade.ts'
import { priceMood, stockLevelOf, type DealLimits, type PriceMood, type StockLevel } from './marketRules.ts'

export type StallView = {
  goodId: GoodId
  name: string
  buyPrice: number
  sellPrice: number
  mood: PriceMood
  level: StockLevel
  stock: number
  /** How well the town is fed with it, for goods it lives on. */
  need: SupplyLevel | undefined
  /** The captain's own lot, in the hold or in the warehouse here. */
  lot: CargoLot
  /** What selling one gives over what it cost, as a share; nothing if there is none. */
  margin: number | undefined
  limits: DealLimits
  terms: TradeTerms
  /** What a deal costs (above zero) or brings (below zero), always as a positive sum. */
  quote: (deal: number) => number
}

/** All a stall shows about one good, for the hold or for the warehouse. */
export const stallViewOf = (
  game: GameState,
  portId: PortId,
  goodId: GoodId,
  via: TradeVia,
): StallView => {
  const { market, player, estate } = game
  const good = GOODS[goodId]
  const stock = market[portId][goodId]
  const terms = termsIn(game, portId)
  const pricing = pricingAt(portId, goodId)
  const buyPrice = buyCost(goodId, stock, 1, pricing) * (1 - terms.buyDiscount)
  const sellPrice = sellRevenue(goodId, stock, 1, pricing) * (1 - terms.spread)
  const warehouse = via === 'store' ? warehouseIn(estate, portId) : undefined
  const lot = (warehouse ?? player.cargo)[goodId]
  const limits = warehouse
    ? {
        buy: maxBuyableToDepot({
          market,
          player,
          warehouse,
          capacity: warehouseCapacityIn(estate, portId),
          portId,
          goodId,
          terms,
        }),
        sell: lot.quantity,
      }
    : {
        buy: maxBuyable(market, player, portId, goodId, terms),
        sell: maxSellable(player, goodId),
      }
  const buyQuote = warehouse ? quoteBuyToDepot : quoteBuy
  const sellQuote = warehouse ? quoteSellFromDepot : quoteSell
  return {
    goodId,
    name: good.name,
    buyPrice,
    sellPrice,
    mood: priceMood(buyPrice, good.basePrice),
    level: stockLevelOf(stock, good.referenceStock * MARKET_SCALE),
    stock,
    need: PORTS[portId].consumes.some((id) => id === goodId)
      ? supplyLevel(supplyRatio(market, portId, goodId, townSize(game.towns, portId)))
      : undefined,
    lot,
    margin: lot.quantity > 0 ? sellPrice / lot.averageCost - 1 : undefined,
    limits,
    terms,
    quote: (deal) =>
      deal === 0 ? 0 : (deal > 0 ? buyQuote : sellQuote)(market, portId, goodId, Math.abs(deal), terms),
  }
}
