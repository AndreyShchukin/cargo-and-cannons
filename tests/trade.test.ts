import { describe, expect, it } from 'vitest'
import { STARTING_GOLD, STARTING_HOLD_CAPACITY } from '../src/data/player.ts'
import { buyCost, createMarket, pricingAt, sellRevenue, setStock } from '../src/engine/market.ts'
import {
  TRADE_SPREAD,
  buy,
  cargoLoad,
  createPlayer,
  freeHoldSpace,
  maxBuyable,
  maxSellable,
  quoteBuy,
  quoteSell,
  sell,
  type Player,
  type TradeResult,
} from '../src/engine/trade.ts'

const market = createMarket()

const expectOk = (result: TradeResult) => {
  if (!result.ok) throw new Error(`trade failed: ${result.error}`)
  return result
}

const withGold = (gold: number): Player => ({ ...createPlayer(), gold })

describe('createPlayer', () => {
  it('starts with the starting gold, an empty hold and the starting capacity', () => {
    const player = createPlayer()
    expect(player.gold).toBe(STARTING_GOLD)
    expect(player.holdCapacity).toBe(STARTING_HOLD_CAPACITY)
    expect(cargoLoad(player)).toBe(0)
    expect(freeHoldSpace(player)).toBe(STARTING_HOLD_CAPACITY)
  })
})

describe('quotes', () => {
  it('rounds the buy cost up to whole ducats', () => {
    const quote = quoteBuy(market, 'lisbon', 'wine', 7)
    expect(quote).toBe(
      Math.ceil(buyCost('wine', market.lisbon.wine, 7, pricingAt('lisbon', 'wine'))),
    )
    expect(Number.isInteger(quote)).toBe(true)
  })

  it('takes the spread off the sell revenue and rounds down', () => {
    const raw = sellRevenue('wine', market.gdansk.wine, 7, pricingAt('gdansk', 'wine'))
    expect(quoteSell(market, 'gdansk', 'wine', 7)).toBe(Math.floor(raw * (1 - TRADE_SPREAD)))
  })

  it('makes an instant buy-and-sell-back lose money', () => {
    const bought = expectOk(
      buy({ market, player: createPlayer(), portId: 'lisbon', goodId: 'wine', quantity: 10 }),
    )
    const sold = expectOk(sell({ ...bought, portId: 'lisbon', goodId: 'wine', quantity: 10 }))
    expect(sold.player.gold).toBeLessThan(STARTING_GOLD)
    expect(sold.profit).toBeLessThan(0)
  })
})

describe('buy', () => {
  it('takes gold, fills the hold and drains the port stock', () => {
    const player = createPlayer()
    const result = expectOk(buy({ market, player, portId: 'lisbon', goodId: 'wine', quantity: 10 }))
    const expected = quoteBuy(market, 'lisbon', 'wine', 10)
    expect(result.total).toBe(expected)
    expect(result.player.gold).toBe(STARTING_GOLD - expected)
    expect(result.player.cargo.wine).toEqual({ quantity: 10, averageCost: expected / 10 })
    expect(result.market.lisbon.wine).toBe(market.lisbon.wine - 10)
  })

  it('keeps the weighted average purchase price across buys', () => {
    const first = expectOk(
      buy({ market, player: createPlayer(), portId: 'lisbon', goodId: 'wine', quantity: 10 }),
    )
    const second = expectOk(buy({ ...first, portId: 'gdansk', goodId: 'wine', quantity: 5 }))
    expect(second.player.cargo.wine.quantity).toBe(15)
    expect(second.player.cargo.wine.averageCost).toBeCloseTo((first.total + second.total) / 15)
  })

  it('does not mutate the inputs', () => {
    const player = createPlayer()
    const before = structuredClone({ market, player })
    buy({ market, player, portId: 'lisbon', goodId: 'wine', quantity: 10 })
    expect({ market, player }).toEqual(before)
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects quantity %s', (quantity) => {
    const result = buy({
      market,
      player: createPlayer(),
      portId: 'lisbon',
      goodId: 'wine',
      quantity,
    })
    expect(result).toEqual({ ok: false, error: 'invalid-quantity' })
  })

  it('rejects a lot the player cannot afford', () => {
    const result = buy({
      market,
      player: withGold(5),
      portId: 'lisbon',
      goodId: 'wine',
      quantity: 1,
    })
    expect(result).toEqual({ ok: false, error: 'not-enough-gold' })
  })

  it('rejects a lot bigger than the free hold space', () => {
    const player = { ...withGold(1_000_000), holdCapacity: 5 }
    const result = buy({ market, player, portId: 'gdansk', goodId: 'grain', quantity: 6 })
    expect(result).toEqual({ ok: false, error: 'not-enough-hold-space' })
  })

  it('rejects a lot bigger than the whole units the port holds', () => {
    const thin = setStock(market, 'lisbon', 'spices', 3.7)
    const player = withGold(1_000_000)
    const result = buy({ market: thin, player, portId: 'lisbon', goodId: 'spices', quantity: 4 })
    expect(result).toEqual({ ok: false, error: 'not-enough-stock' })
    expect(buy({ market: thin, player, portId: 'lisbon', goodId: 'spices', quantity: 3 }).ok).toBe(
      true,
    )
  })
})

describe('sell', () => {
  const bought = expectOk(
    buy({ market, player: createPlayer(), portId: 'lisbon', goodId: 'wine', quantity: 20 }),
  )

  it('pays gold, empties the hold, fills the port stock and reports profit', () => {
    const result = expectOk(sell({ ...bought, portId: 'gdansk', goodId: 'wine', quantity: 8 }))
    const expected = quoteSell(bought.market, 'gdansk', 'wine', 8)
    expect(result.total).toBe(expected)
    expect(result.player.gold).toBe(bought.player.gold + expected)
    expect(result.player.cargo.wine.quantity).toBe(12)
    expect(result.player.cargo.wine.averageCost).toBe(bought.player.cargo.wine.averageCost)
    expect(result.market.gdansk.wine).toBe(bought.market.gdansk.wine + 8)
    expect(result.profit).toBeCloseTo(expected - bought.player.cargo.wine.averageCost * 8)
  })

  it('earns a profit on the producer-to-consumer route', () => {
    const result = expectOk(sell({ ...bought, portId: 'gdansk', goodId: 'wine', quantity: 20 }))
    expect(result.profit).toBeGreaterThan(0)
  })

  it('resets the purchase price once the lot is sold out', () => {
    const result = expectOk(sell({ ...bought, portId: 'gdansk', goodId: 'wine', quantity: 20 }))
    expect(result.player.cargo.wine).toEqual({ quantity: 0, averageCost: 0 })
  })

  it('rejects selling more than the hold carries', () => {
    const result = sell({ ...bought, portId: 'gdansk', goodId: 'wine', quantity: 21 })
    expect(result).toEqual({ ok: false, error: 'not-enough-cargo' })
  })

  it('rejects an invalid quantity', () => {
    const result = sell({ ...bought, portId: 'gdansk', goodId: 'wine', quantity: 0 })
    expect(result).toEqual({ ok: false, error: 'invalid-quantity' })
  })
})

describe('maxBuyable', () => {
  it('is limited by gold: the max lot is affordable and one more is not', () => {
    const player = withGold(300)
    const max = maxBuyable(market, player, 'lisbon', 'wine')
    expect(max).toBeGreaterThan(0)
    expect(quoteBuy(market, 'lisbon', 'wine', max)).toBeLessThanOrEqual(300)
    expect(quoteBuy(market, 'lisbon', 'wine', max + 1)).toBeGreaterThan(300)
  })

  it('is limited by free hold space', () => {
    const player = { ...withGold(1_000_000), holdCapacity: 7 }
    expect(maxBuyable(market, player, 'gdansk', 'grain')).toBe(7)
  })

  it('is limited by the port stock', () => {
    const thin = setStock(market, 'lisbon', 'spices', 3.7)
    expect(maxBuyable(thin, withGold(1_000_000), 'lisbon', 'spices')).toBe(3)
  })

  it('is zero when broke', () => {
    expect(maxBuyable(market, withGold(0), 'lisbon', 'wine')).toBe(0)
  })
})

describe('maxSellable', () => {
  it('is what the hold carries', () => {
    const bought = expectOk(
      buy({ market, player: createPlayer(), portId: 'lisbon', goodId: 'wine', quantity: 4 }),
    )
    expect(maxSellable(bought.player, 'wine')).toBe(4)
    expect(maxSellable(bought.player, 'rum')).toBe(0)
  })
})
