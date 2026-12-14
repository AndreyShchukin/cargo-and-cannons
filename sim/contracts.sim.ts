import { it } from 'vitest'
import { daysBetween } from './bot.ts'
import { GOODS } from '../src/data/goods.ts'
import { BIG_MARKETS, PORT_IDS, pricingAt } from '../src/data/ports.ts'
import { DAILY_UPKEEP_SHARE, SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { SAILOR_WAGE } from '../src/data/crew.ts'
import { contractIn } from '../src/engine/errands.ts'
import { buyCost, createMarket } from '../src/engine/market.ts'

const SHIPS = (process.env.SHIPS ?? 'fluyt,nava,galleon,carrack').split(',') as ShipTypeId[]
const WEEKS = Number(process.env.WEEKS ?? 12)

/**
 * Net ducats a day from great contracts: buy the whole lot in the best port
 * with markets at rest, sail it in, sail back empty. Wages and upkeep counted.
 */
it('great contracts per ship', () => {
  const market = createMarket()
  for (const type of SHIPS) {
    const { speed, crew, price, hold } = SHIP_TYPES[type]
    const daily = crew.min * SAILOR_WAGE + price * DAILY_UPKEEP_SHARE
    const rows: number[] = []
    const examples: string[] = []
    for (let week = 0; week < WEEKS; week++) {
      for (const dest of BIG_MARKETS) {
        const c = contractIn(dest, week * 7)
        if (!c || c.quantity > hold) continue
        let best = { per: -1e9, src: '' }
        for (const src of PORT_IDS) {
          if (src === dest || market[src][c.goodId] < c.quantity) continue
          const cost = buyCost(c.goodId, market[src][c.goodId], c.quantity, pricingAt(src, c.goodId))
          const days = daysBetween(src, dest, speed)
          if (c.dueDay - week * 7 < days * 2) continue
          const per = (c.reward - cost - daily * days * 2) / (days * 2)
          if (per > best.per) best = { per, src }
        }
        rows.push(best.per)
        if (week < 2)
          examples.push(
            `${GOODS[c.goodId].name} ${c.quantity} -> ${dest} for ${c.reward} (from ${best.src}): ${Math.round(best.per)}/day`,
          )
      }
    }
    rows.sort((a, b) => a - b)
    const median = rows[Math.floor(rows.length / 2)] ?? 0
    console.log(
      `${type.padEnd(8)} hold ${hold}: contracts ${rows.length}, median ${Math.round(median)}/day, best ${Math.round(rows.at(-1) ?? 0)}, worst ${Math.round(rows[0] ?? 0)}`,
    )
    if (type === SHIPS.at(-1)) console.log(examples.join('\n'))
  }
})
