/**
 * How a deal is struck at a stall. Goods lie on the table between the merchant
 * and the captain: a deal above zero is bought, below zero is sold. Nothing
 * changes hands until they shake on it, so a big lot is still one deal.
 */

export type DealLimits = {
  /** The most that fits, is in stock and can be paid for. */
  buy: number
  /** All the captain has here to sell. */
  sell: number
}

export const clampDeal = (deal: number, { buy, sell }: DealLimits): number => {
  const clamped = Math.min(buy, Math.max(-sell, Math.trunc(deal)))
  // Never minus zero: it would read as a sale.
  return clamped || 0
}

export type LotKind = 'piece' | 'crate' | 'cart' | 'all'

export type Lot = { kind: LotKind; size: number }

const LOT_SIZES = [
  { kind: 'piece', size: 1 },
  { kind: 'crate', size: 10 },
  { kind: 'cart', size: 100 },
] as const satisfies readonly Lot[]

/** The lots that can be taken from a pile of so many: one, ten, a hundred, and all at once. */
export const lotsFrom = (pile: number): Lot[] => {
  const lots: Lot[] = LOT_SIZES.filter(({ size }) => size <= pile)
  return pile > 1 && lots.every(({ size }) => size !== pile)
    ? [...lots, { kind: 'all', size: pile }]
    : lots
}

/** What lies on the table, in carts, crates and loose pieces. */
export const pileOf = (quantity: number): { kind: Exclude<LotKind, 'all'>; size: number; count: number }[] => {
  const count = Math.abs(quantity)
  return [
    { kind: 'cart' as const, size: 100, count: Math.floor(count / 100) },
    { kind: 'crate' as const, size: 10, count: Math.floor((count % 100) / 10) },
    { kind: 'piece' as const, size: 1, count: count % 10 },
  ].filter((lot) => lot.count > 0)
}

/** Takes a lot back off the table; it can empty the table but never turn a purchase into a sale. */
export const takeBack = (deal: number, size: number): number =>
  deal > 0 ? Math.max(0, deal - size) : Math.min(0, deal + size) || 0

export type StockLevel = 0 | 1 | 2 | 3

/** How much the port holds next to what is normal for the good. */
export const stockLevelOf = (stock: number, usual: number): StockLevel => {
  if (stock < 1) return 0
  const share = stock / usual
  if (share < 0.5) return 1
  return share < 1.3 ? 2 : 3
}

export const STOCK_WORDS = ['немає', 'мало', 'є', 'багато'] as const satisfies Record<StockLevel, string>

export type PriceMood = 'cheap' | 'usual' | 'dear'

/** Buying at this share of the usual price or less is a bargain; from the next one up, dear. */
const CHEAP_SHARE = 0.8
const DEAR_SHARE = 1.3

export const priceMood = (price: number, usual: number): PriceMood => {
  const share = price / usual
  if (share <= CHEAP_SHARE) return 'cheap'
  return share >= DEAR_SHARE ? 'dear' : 'usual'
}
