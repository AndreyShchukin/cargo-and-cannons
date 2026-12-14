/**
 * Balance check: prints starting prices per port and how a flooded market recovers.
 * Run: node scripts/simulate-market.ts [seed]
 */
import { GOOD_IDS, GOODS } from '../src/data/goods.ts'
import { PORT_IDS, PORTS } from '../src/data/ports.ts'
import {
  advanceMarketDay,
  createMarket,
  PLAIN_PRICING,
  pricingAt,
  sellRevenue,
  setStock,
  unitPrice,
} from '../src/engine/market.ts'
import { createRng } from '../src/engine/rng.ts'

const seed = Number(process.argv[2] ?? 1)
const pad = (text: string, width: number) => text.padStart(width)

const market = createMarket()
console.log('Стартові ціни\n')
console.log(pad('', 12) + GOOD_IDS.map((id) => pad(GOODS[id].name, 8)).join(''))
for (const portId of PORT_IDS) {
  const row = GOOD_IDS.map((id) => pad(unitPrice(id, market[portId][id], pricingAt(portId, id)).toFixed(1), 8))
  console.log(pad(PORTS[portId].name, 12) + row.join(''))
}

console.log('\nНайкращі маршрути (купити 1 од. дешево, продати дорого)\n')
const routes = GOOD_IDS.flatMap((goodId) =>
  PORT_IDS.flatMap((from) =>
    PORT_IDS.map((to) => ({
      goodId,
      from,
      to,
      margin: unitPrice(goodId, market[to][goodId], pricingAt(to, goodId)) -
        unitPrice(goodId, market[from][goodId], pricingAt(from, goodId)),
    })),
  ),
)
  .filter((route) => route.margin > 0)
  .sort((a, b) => b.margin - a.margin)
  .slice(0, 8)
for (const { goodId, from, to, margin } of routes) {
  console.log(`${GOODS[goodId].name}: ${PORTS[from].name} → ${PORTS[to].name}  +${margin.toFixed(1)}`)
}

const lot = 50
const stock = market.antwerp.wine
console.log(`\nПродаж ${lot} вина в Антверпені: ${sellRevenue('wine', stock, lot, PLAIN_PRICING).toFixed(0)} монет`)
console.log(`Відновлення ціни вина в Антверпені після продажу (seed ${seed})\n`)
const rng = createRng(seed)
let state = setStock(market, 'antwerp', 'wine', stock + lot)
for (let day = 0; day <= 20; day++) {
  if (day % 4 === 0) {
    const price = unitPrice('wine', state.antwerp.wine, PLAIN_PRICING)
    console.log(`день ${pad(String(day), 2)}: запас ${pad(state.antwerp.wine.toFixed(0), 4)}, ціна ${price.toFixed(1)}`)
  }
  state = advanceMarketDay(state, rng)
}
