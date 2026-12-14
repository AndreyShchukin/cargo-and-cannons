import { test } from 'vitest'
import { PORT_IDS, PORTS, pricingAt, type PortId } from '../src/data/ports.ts'
import type { GoodId } from '../src/data/goods.ts'
import { advanceMarketDay, createMarket, setStock, unitPrice } from '../src/engine/market.ts'
import { advanceTowns, marketTarget, townSize, type Towns } from '../src/engine/towns.ts'
import { createRng } from '../src/engine/rng.ts'

type Delivery = { port: PortId; good: GoodId; units: number; every: number }

const run = (days: number, deliveries: Delivery[], seed = 1) => {
  const rng = createRng(seed)
  let market = createMarket()
  let towns: Towns | undefined
  let shortages = 0
  for (let day = 2; day <= days + 1; day++) {
    const grown = advanceTowns(towns, market, day)
    towns = grown.towns
    shortages += grown.shortages.length
    const t = towns
    market = advanceMarketDay(market, rng, (p, g) => marketTarget(t, p, g, day))
    for (const d of deliveries) {
      if (day % d.every === 0)
        market = setStock(market, d.port, d.good, market[d.port][d.good] + d.units)
    }
  }
  return { towns: towns!, market, shortages }
}

test('towns over time', () => {
  for (const days of [180, 365, 730]) {
    const idle = run(days, [])
    const sizes = PORT_IDS.map((p) => townSize(idle.towns, p))
    console.log(
      `idle ${days}d shortages=${idle.shortages} min=${Math.min(...sizes).toFixed(2)} max=${Math.max(...sizes).toFixed(2)}`,
      PORT_IDS.map((p) => `${p}:${townSize(idle.towns, p).toFixed(2)}`).join(' '),
    )
  }
  const cases: [string, Delivery[]][] = [
    ['venice 100 grain / 15d', [{ port: 'venice', good: 'grain', units: 100, every: 15 }]],
    ['venice 100 grain / 7d', [{ port: 'venice', good: 'grain', units: 100, every: 7 }]],
    [
      'venice 100 grain+100 fish / 7d',
      [
        { port: 'venice', good: 'grain', units: 100, every: 7 },
        { port: 'venice', good: 'fish', units: 100, every: 7 },
      ],
    ],
    [
      'venice 15/day each need',
      PORTS.venice.consumes.map((good) => ({
        port: 'venice' as PortId,
        good,
        units: 15,
        every: 1,
      })),
    ],
  ]
  for (const [name, deliveries] of cases) {
    for (const days of [90, 180, 365]) {
      const r = run(days, deliveries)
      const s = townSize(r.towns, 'venice')
      const grainPrice = unitPrice('grain', r.market.venice.grain, pricingAt('venice', 'grain'))
      const saltPrice = unitPrice('salt', r.market.venice.salt, pricingAt('venice', 'salt'))
      console.log(
        `${name} ${days}d size=${s.toFixed(2)} grain=${grainPrice.toFixed(1)} salt=${saltPrice.toFixed(1)}`,
      )
    }
  }
})
