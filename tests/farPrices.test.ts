import { describe, expect, it } from 'vitest'
import { GOOD_IDS, GOODS } from '../src/data/goods.ts'
import {
  PORT_IDS,
  MARKET_SCALE,
  PORTS,
  TARGET_STOCK_FACTOR,
  goodRole,
  marketDepth,
  pricingAt,
  targetStock,
} from '../src/data/ports.ts'
import { FAR_PRICE, FAR_STOCK, REGION_IDS, farPrice, farStock, regionHops } from '../src/data/regions.ts'
import { unitPrice } from '../src/engine/market.ts'
import { balanceVerdict, bestCircuits, type Leg } from '../sim/circuits.ts'
import { GAME_STATE_VERSION, createGame } from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

describe('home region of a good', () => {
  it('counts hops the same both ways, and zero at home', () => {
    for (const a of REGION_IDS) {
      expect(regionHops(a, a)).toBe(0)
      for (const b of REGION_IDS) expect(regionHops(a, b)).toBe(regionHops(b, a))
    }
    expect(regionHops('europe', 'farEast')).toBe(4)
  })

  it('keeps less and pays more the further from home', () => {
    for (let hops = 1; hops < FAR_PRICE.length; hops++) {
      expect(farStock(hops)).toBeLessThan(farStock(hops - 1))
      expect(farPrice(hops)).toBeGreaterThan(farPrice(hops - 1))
    }
    expect(farStock(9)).toBe(FAR_STOCK.at(-1))
  })

  it('changes nothing for European goods in European ports', () => {
    const goods = GOOD_IDS.filter((goodId) => GOODS[goodId].home === 'europe')
    expect(goods).toHaveLength(GOOD_IDS.length - 14)
    for (const portId of PORT_IDS.filter((port) => PORTS[port].region === 'europe'))
      for (const goodId of goods) {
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

  it('makes ivory dearer in Lisbon than on the Gold Coast, and European cloth dearer there', () => {
    expect(pricingAt('lisbon', 'ivory').markup).toBe(farPrice(1))
    expect(pricingAt('elmina', 'ivory').markup).toBe(1)
    expect(pricingAt('elmina', 'cloth').markup).toBe(farPrice(1))
    expect(targetStock('elmina', 'cloth')).toBeLessThan(targetStock('marseille', 'cloth'))
  })

  it('opens a ~6x gap one hop from home and a ~20x gap three hops away (Europe and the Indies)', () => {
    const ref = GOODS.spices.referenceStock
    const atHome = unitPrice('spices', ref * TARGET_STOCK_FACTOR.produces, { depth: 1, markup: 1 })
    const buyer = (hops: number) =>
      unitPrice('spices', ref * TARGET_STOCK_FACTOR.consumes * farStock(hops), {
        depth: 1,
        markup: farPrice(hops),
      }) / atHome
    expect(buyer(1)).toBeGreaterThan(5)
    expect(buyer(1)).toBeLessThan(7)
    expect(buyer(3)).toBeGreaterThan(17)
    expect(buyer(3)).toBeLessThan(24)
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

describe('saves from before the Atlantic opened', () => {
  it('gain the new ports and ivory, keeping everything old', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const game = createGame(1)
    const { angra: _a, ribeiraGrande: _r, elmina: _e, arkhangelsk: _k, ...oldMarket } = game.market
    const withoutIvory = Object.fromEntries(
      Object.entries(oldMarket).map(([port, { ivory: _i, ...stocks }]) => [
        port,
        { ...stocks, wine: port === 'genoa' ? 777 : stocks.wine },
      ]),
    )
    const { ivory: _c, ...cargo } = game.player.cargo
    const { angra: _ya, ribeiraGrande: _yr, elmina: _ye, arkhangelsk: _yk, ...yards } = game.yards
    const old = { ...game, version: 21, market: withoutIvory, yards, player: { ...game.player, cargo } }
    storage.setItem(SAVE_KEY, JSON.stringify(old))
    const loaded = loadGame(storage)
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    // Kept, then thinned with every market at version 31.
    expect(loaded?.market.genoa.wine).toBeCloseTo(777 * MARKET_SCALE)
    expect(loaded?.market.elmina.ivory).toBe(targetStock('elmina', 'ivory'))
    expect(loaded?.market.lisbon.ivory).toBe(game.market.lisbon.ivory)
    expect(loaded?.player.cargo.ivory.quantity).toBe(0)
    expect(loaded?.yards.arkhangelsk).toEqual(game.yards.arkhangelsk)
    expect(loaded?.towns?.elmina).toEqual(game.towns?.elmina)
  })
})
