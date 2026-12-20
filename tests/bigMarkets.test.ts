import { describe, expect, it } from 'vitest'
import {
  BIG_MARKET_DEPTH,
  MARKET_SCALE,
  marketDepth,
  pricingAt,
  targetStock,
} from '../src/data/ports.ts'
import { createMarket, sellRevenue, unitPrice } from '../src/engine/market.ts'
import { createGame } from '../src/state/game.ts'
import { loadGame, SAVE_KEY } from '../src/state/save.ts'

describe('big markets', () => {
  it('keep deeper stocks at the same resting prices', () => {
    expect(marketDepth('genoa')).toBe(BIG_MARKET_DEPTH * MARKET_SCALE)
    expect(marketDepth('bergen')).toBe(MARKET_SCALE)
    const market = createMarket()
    // Both buy spices in: Lisbon keeps twice Marseille's stock at the same price.
    expect(targetStock('lisbon', 'spices')).toBe(
      targetStock('marseille', 'spices') * BIG_MARKET_DEPTH,
    )
    expect(unitPrice('spices', market.lisbon.spices, pricingAt('lisbon', 'spices'))).toBeCloseTo(
      unitPrice('spices', market.marseille.spices, pricingAt('marseille', 'spices')),
    )
  })

  it('pay more for a big lot than a small market does', () => {
    const market = createMarket()
    const lot = 300
    const big = sellRevenue('spices', market.lisbon.spices, lot, pricingAt('lisbon', 'spices'))
    const small = sellRevenue(
      'spices',
      market.marseille.spices,
      lot,
      pricingAt('marseille', 'spices'),
    )
    expect(big).toBeGreaterThan(small * 1.15)
  })

  it('deepen the stocks of older saves so prices stay where they were', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const game = createGame(1)
    const shallow = { ...game.market, genoa: { ...game.market.genoa, wine: 500 } }
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, market: shallow, version: 20 }))
    const loaded = loadGame(storage)
    // Deepened at version 21, then thinned with every market at version 31.
    expect(loaded?.market.genoa.wine).toBeCloseTo(500 * BIG_MARKET_DEPTH * MARKET_SCALE)
    expect(loaded?.market.bergen.wine).toBeCloseTo(game.market.bergen.wine * MARKET_SCALE)
  })
})
