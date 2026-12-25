import { GOOD_IDS, GOODS, type GoodId } from '../../data/goods.ts'

/** Whom the captain can walk up to on the square: a good's stall, or a guest who buys rarities. */
export type MarketSpotId = GoodId | 'antiquary' | 'apothecary'

export const isGoodSpot = (spot: MarketSpotId): spot is GoodId => GOOD_IDS.some((id) => id === spot)

export const marketSpotLabel = (spot: MarketSpotId): string =>
  isGoodSpot(spot) ? GOODS[spot].name : spot === 'antiquary' ? 'Антиквар' : 'Аптекар'
