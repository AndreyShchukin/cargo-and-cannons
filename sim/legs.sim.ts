import { it } from 'vitest'
import { buyCost, sellRevenue, createMarket } from '../src/engine/market.ts'
import { GOOD_IDS } from '../src/data/goods.ts'
import { PORT_IDS, pricingAt } from '../src/data/ports.ts'
import { daysBetween } from './bot.ts'
it('legs', () => {
  const m = createMarket()
  for (const q of [100, 400]) {
    console.log(
      `\nbest single good per leg, ${q} units, markets at rest; profit (per day at 85 nm/day)`,
    )
    for (const a of PORT_IDS)
      for (const b of PORT_IDS) {
        if (a === b) continue
        let best = { g: '', p: -1e9 }
        for (const g of GOOD_IDS) {
          const p = sellRevenue(g, m[b][g], q, pricingAt(b, g)) * 0.95 - buyCost(g, m[a][g], q, pricingAt(a, g))
          if (p > best.p) best = { g, p }
        }
        if (best.p > 0)
          console.log(
            `  ${a}>${b}: ${best.g} ${Math.round(best.p)} (${Math.round(best.p / daysBetween(a, b, 85))}/day, ${daysBetween(a, b, 85)}d)`,
          )
      }
  }
})
