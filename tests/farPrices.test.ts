import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS } from '../src/data/goods.ts'
import {
  PORT_IDS,
  TARGET_STOCK_FACTOR,
  goodRole,
  marketDepth,
  pricingAt,
  targetStock,
} from '../src/data/ports.ts'
import { FAR_PRICE, FAR_STOCK, REGION_IDS, farPrice, farStock, regionHops } from '../src/data/regions.ts'
import { unitPrice } from '../src/engine/market.ts'
import { balanceVerdict, bestCircuits, type Leg } from '../sim/circuits.ts'

describe('home region of a good', () => {
  it('counts hops the same both ways, and zero at home', () => {
    for (const a of REGION_IDS) {
      expect(regionHops(a, a)).toBe(0)
      for (const b of REGION_IDS) expect(regionHops(a, b)).toBe(regionHops(b, a))
    }
    expect(regionHops('europe', 'farEast')).toBe(3)
  })

  it('keeps less and pays more the further from home', () => {
    for (let hops = 1; hops < FAR_PRICE.length; hops++) {
      expect(farStock(hops)).toBeLessThan(farStock(hops - 1))
      expect(farPrice(hops)).toBeGreaterThan(farPrice(hops - 1))
    }
    expect(farStock(9)).toBe(FAR_STOCK.at(-1))
  })

  it('changes nothing in Europe: every good is at home there', () => {
    for (const goodId of GOOD_IDS) expect(GOODS[goodId].home).toBe('europe')
    for (const portId of PORT_IDS)
      for (const goodId of GOOD_IDS) {
        expect(pricingAt(portId, goodId).markup).toBe(1)
        expect(targetStock(portId, goodId)).toBe(
          Math.round(
            GOODS[goodId].referenceStock *
              marketDepth(portId) *
              TARGET_STOCK_FACTOR[goodRole(portId, goodId)],
          ),
        )
      }
  })

  it('opens a 6-9x gap between a producer at home and a buyer three hops away', () => {
    const ref = GOODS.spices.referenceStock
    const atHome = unitPrice('spices', ref * TARGET_STOCK_FACTOR.produces, { depth: 1, markup: 1 })
    const farAway = unitPrice('spices', ref * TARGET_STOCK_FACTOR.consumes * farStock(3), {
      depth: 1,
      markup: farPrice(3),
    })
    expect(farAway / atHome).toBeGreaterThan(6)
    expect(farAway / atHome).toBeLessThan(9)
  })
})

describe('circuit balance bot', () => {
  const leg = (from: Leg['from'], to: Leg['to'], days: number, profit: number): Leg => ({
    from,
    to,
    days,
    profit,
    risk: 0,
    cargo: {},
  })

  it('finds the best round trip per region set and skips legs past the stores', () => {
    const legs = [
      leg('lisbon', 'antwerp', 10, 3000),
      leg('antwerp', 'lisbon', 10, 1000),
      leg('antwerp', 'london', 2, 900),
      leg('london', 'lisbon', 9, 2000),
      leg('lisbon', 'venice', 50, 90000),
      leg('venice', 'lisbon', 50, 90000),
    ]
    const best = bestCircuits(legs, 100, { storeDays: 40 })
    expect(best.get('europe')?.ports).toEqual(['lisbon', 'antwerp', 'london'])
    expect(best.get('europe')?.perDay).toBeCloseTo((3000 + 900 + 2000) / 21 - 100)
  })

  it('flags a region more than 20% off Europe', () => {
    const verdict = balanceVerdict(
      new Map([
        ['europe', { ports: [], days: 10, perDay: 1000 }],
        ['atlantic+europe', { ports: [], days: 30, perDay: 1150 }],
        ['europe+indian', { ports: [], days: 90, perDay: 1300 }],
      ]),
    )
    expect(verdict.map((v) => v.ok)).toEqual([true, true, false])
  })
})
