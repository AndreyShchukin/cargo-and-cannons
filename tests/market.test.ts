import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS } from '../src/data/goods.ts'
import { PORT_IDS, targetStock } from '../src/data/ports.ts'
import {
  MAX_PRICE_FACTOR,
  MIN_PRICE_FACTOR,
  advanceMarketDay,
  buyCost,
  createMarket,
  sellRevenue,
  setStock,
  unitPrice,
  PLAIN_PRICING,
  MAX_DAILY_RECOVERY,
  MIN_DAILY_RECOVERY,
} from '../src/engine/market.ts'
import { createRng } from '../src/engine/rng.ts'

const { basePrice: wineBase, referenceStock: wineRef } = GOODS.wine

describe('unitPrice', () => {
  it('equals the base price at the reference stock', () => {
    expect(unitPrice('wine', wineRef, PLAIN_PRICING)).toBeCloseTo(wineBase)
  })

  it('rises as stock falls and falls as stock rises', () => {
    expect(unitPrice('wine', wineRef / 2, PLAIN_PRICING)).toBeGreaterThan(wineBase)
    expect(unitPrice('wine', wineRef * 2, PLAIN_PRICING)).toBeLessThan(wineBase)
  })

  it('follows P = P_base × (S_ref / S) ^ k inside the clamp', () => {
    expect(unitPrice('wine', wineRef / 2, PLAIN_PRICING)).toBeCloseTo(wineBase * 2 ** 0.65)
  })

  it('is clamped to 0.3–3 × base', () => {
    expect(unitPrice('wine', 1, PLAIN_PRICING)).toBeCloseTo(wineBase * MAX_PRICE_FACTOR)
    expect(unitPrice('wine', 0, PLAIN_PRICING)).toBeCloseTo(wineBase * MAX_PRICE_FACTOR)
    expect(unitPrice('wine', -5, PLAIN_PRICING)).toBeCloseTo(wineBase * MAX_PRICE_FACTOR)
    expect(unitPrice('wine', wineRef * 1000, PLAIN_PRICING)).toBeCloseTo(wineBase * MIN_PRICE_FACTOR)
  })

  it('makes goods cheap at producers and dear at consumers', () => {
    const market = createMarket()
    expect(unitPrice('wine', market.lisbon.wine, PLAIN_PRICING)).toBeLessThan(wineBase)
    expect(unitPrice('wine', market.antwerp.wine, PLAIN_PRICING)).toBeGreaterThan(wineBase)
  })
})

describe('buyCost and sellRevenue', () => {
  it('costs more per unit for bigger lots', () => {
    const small = buyCost('wine', wineRef, 10, PLAIN_PRICING) / 10
    const big = buyCost('wine', wineRef, 100, PLAIN_PRICING) / 100
    expect(big).toBeGreaterThan(small)
  })

  it('pays less per unit for bigger lots', () => {
    const small = sellRevenue('wine', wineRef, 10, PLAIN_PRICING) / 10
    const big = sellRevenue('wine', wineRef, 100, PLAIN_PRICING) / 100
    expect(big).toBeLessThan(small)
  })

  it('returns zero for an empty lot', () => {
    expect(buyCost('wine', wineRef, 0, PLAIN_PRICING)).toBe(0)
    expect(sellRevenue('wine', wineRef, 0, PLAIN_PRICING)).toBe(0)
  })

  it('never lets a buy-then-sell round trip make money', () => {
    const cost = buyCost('wine', wineRef, 30, PLAIN_PRICING)
    const revenue = sellRevenue('wine', wineRef - 30, 30, PLAIN_PRICING)
    expect(revenue).toBeLessThanOrEqual(cost)
  })
})

describe('createMarket', () => {
  it('starts every stock at its target', () => {
    const market = createMarket()
    for (const portId of PORT_IDS) {
      for (const goodId of GOOD_IDS) {
        expect(market[portId][goodId]).toBe(targetStock(portId, goodId))
      }
    }
  })
})

describe('advanceMarketDay', () => {
  it('closes 7.5–15% of the gap to the target each day', () => {
    const target = targetStock('lisbon', 'wine')
    const drained = setStock(createMarket(), 'lisbon', 'wine', 0)
    const next = advanceMarketDay(drained, createRng(1))
    expect(next.lisbon.wine).toBeGreaterThanOrEqual(target * MIN_DAILY_RECOVERY)
    expect(next.lisbon.wine).toBeLessThanOrEqual(target * MAX_DAILY_RECOVERY)
  })

  it('pulls an overstocked market back down', () => {
    const target = targetStock('antwerp', 'wine')
    const flooded = setStock(createMarket(), 'antwerp', 'wine', target * 10)
    const next = advanceMarketDay(flooded, createRng(1))
    expect(next.antwerp.wine).toBeLessThan(target * 10)
    expect(next.antwerp.wine).toBeGreaterThan(target)
  })

  it('converges to the target over time', () => {
    const rng = createRng(5)
    let market = setStock(createMarket(), 'gdansk', 'wine', 0)
    for (let day = 0; day < 120; day++) market = advanceMarketDay(market, rng)
    expect(market.gdansk.wine).toBeCloseTo(targetStock('gdansk', 'wine'), 0)
  })

  it('leaves stocks already at target unchanged', () => {
    const market = createMarket()
    expect(advanceMarketDay(market, createRng(9))).toEqual(market)
  })

  it('is deterministic for the same seed', () => {
    const drained = setStock(createMarket(), 'madeira', 'grain', 0)
    expect(advanceMarketDay(drained, createRng(42))).toEqual(
      advanceMarketDay(drained, createRng(42)),
    )
  })

  it('does not mutate the input', () => {
    const drained = setStock(createMarket(), 'madeira', 'grain', 0)
    const snapshot = structuredClone(drained)
    advanceMarketDay(drained, createRng(1))
    expect(drained).toEqual(snapshot)
  })
})
