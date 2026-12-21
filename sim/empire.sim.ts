import { createBank, type Bank } from '../src/engine/bank.ts'
import { it } from 'vitest'
import { createMarket, advanceMarketDay } from '../src/engine/market.ts'
import { createRng } from '../src/engine/rng.ts'
import { createEstate, produceDay, warehouseUpkeep, type Estate } from '../src/engine/production.ts'
import { tendHoldings } from '../src/engine/realEstate.ts'
import { defaultOrders, runStewards } from '../src/engine/stewards.ts'
import { emptyCargo } from '../src/engine/trade.ts'

const run = (label: string, estate0: Estate, cost: number) => {
  let market = createMarket()
  const rng = createRng(42)
  let estate: Estate = {
    ...estate0,
    stewards: {
      gdansk: {
        name: 'x',
        skill: 2,
        toBank: true,
        orders: defaultOrders(estate0, market, 'gdansk'),
      },
    },
  }
  let bank: Bank = { ...createBank(), deposit: 3000 }
  const start = bank.deposit
  let upkeep = 0
  const tot: Record<string, number> = {}
  for (let d = 1; d <= 365; d++) {
    market = advanceMarketDay(market, rng)
    estate = tendHoldings(estate).estate
    estate = produceDay(estate).estate
    const r = runStewards(estate, market, bank, d)
    estate = r.estate
    market = r.market
    bank = r.bank
    upkeep += warehouseUpkeep(estate)
    const last = estate.stewards?.gdansk?.last
    for (const d2 of last?.sold ?? [])
      tot['sold ' + d2.goodId] = (tot['sold ' + d2.goodId] ?? 0) + d2.units
    for (const d2 of last?.bought ?? [])
      tot['bought ' + d2.goodId] = (tot['bought ' + d2.goodId] ?? 0) + d2.units
    if (r.quit.length) {
      console.log(label, 'quit day', d)
      break
    }
  }
  const net = (bank.deposit - start - upkeep) / 365
  console.log(
    label,
    JSON.stringify(tot),
    JSON.stringify(estate0.stewards ?? defaultOrders(estate0, createMarket(), 'gdansk')),
  )
  console.log(label, 'net/day', Math.round(net), 'invest', cost, 'payback', Math.round(cost / net))
}

it('empire', () => {
  const base: Estate = { ...createEstate(), warehouses: { gdansk: emptyCargo() } }
  run('distillery L1 buys grain', { ...base, workshops: ['distillery'] }, 600 + 2000)
  run(
    'distillery L3 + wh L3 buys grain',
    {
      ...base,
      workshops: ['distillery'],
      workshopLevels: { distillery: 3 },
      warehouseLevels: { gdansk: 3 },
    },
    600 + 1200 + 2400 + 2000 + 2500 + 5000,
  )
  run(
    'distillery L3 + manor + wh3',
    {
      ...base,
      workshops: ['distillery'],
      workshopLevels: { distillery: 3 },
      warehouseLevels: { gdansk: 3 },
      holdings: { gdansk: { houses: 0, hasManor: true, till: 0 } },
    },
    600 + 1200 + 2400 + 2000 + 2500 + 5000 + 8000,
  )
  run(
    '3 houses',
    { ...base, holdings: { gdansk: { houses: 3, hasManor: false, till: 0 } } },
    600 + 3 * 1400,
  )
  run(
    'manor only',
    { ...base, holdings: { gdansk: { houses: 0, hasManor: true, till: 0 } } },
    600 + 8000,
  )
})
