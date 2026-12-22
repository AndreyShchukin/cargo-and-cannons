import { describe, expect, it } from 'vitest'
import { STEWARD_BANK_FEE, STEWARD_SELL_LIMIT, STEWARDS } from '../src/data/stewards.ts'
import { createBank } from '../src/engine/bank.ts'
import { createMarket } from '../src/engine/market.ts'
import { buyWarehouse, buyWorkshop, createEstate, type Estate } from '../src/engine/production.ts'
import { buyHouse, holdingIn } from '../src/engine/realEstate.ts'
import {
  defaultOrders,
  dismissSteward,
  hireSteward,
  runStewards,
  setStandingOrder,
  stewardIn,
  stewardInTavern,
  stewardSellLimit,
  unitSellPrice,
  type Steward,
} from '../src/engine/stewards.ts'
import { addToLot, createPlayer, type Player } from '../src/engine/trade.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { createGame, hireStewardHere, passDay } from '../src/state/game.ts'

const player = (gold: number): Player => ({ ...createPlayer(), gold })

/** First day a steward sits in this tavern. */
const dayWithSteward = (portId: (typeof PORT_IDS)[number]): number => {
  for (let day = 1; day < 100; day++) if (stewardInTavern(portId, day)) return day
  throw new Error('no steward in 100 days')
}

const withWarehouse = (): { estate: Estate; player: Player } => {
  const bought = buyWarehouse({ estate: createEstate(), player: player(20_000), portId: 'gdansk' })
  if (!bought.ok) throw new Error(bought.error)
  return bought
}

const steward = (orders: Steward['orders'], toBank = true): Steward => ({
  name: 'Даніель Шмідт',
  skill: 3,
  orders,
  toBank,
})

const placed = (estate: Estate, s: Steward): Estate => ({ ...estate, stewards: { gdansk: s } })

describe('hiring a steward', () => {
  it('sits in some taverns on some days, by a fixed roll', () => {
    const days = Array.from({ length: 60 }, (_, i) => stewardInTavern('lisbon', i + 1))
    const present = days.filter(Boolean).length
    expect(present).toBeGreaterThan(10)
    expect(present).toBeLessThan(50)
    expect(stewardInTavern('lisbon', 5)).toEqual(stewardInTavern('lisbon', 5))
  })

  it('takes an advance and needs something to look after', () => {
    const day = dayWithSteward('gdansk')
    const market = createMarket()
    expect(
      hireSteward({ estate: createEstate(), player: player(5000), market, portId: 'gdansk', day }),
    ).toEqual({ ok: false, error: 'nothing-to-manage' })
    const hired = hireSteward({ ...withWarehouse(), market, portId: 'gdansk', day })
    if (!hired.ok) throw new Error(hired.error)
    const skill = stewardInTavern('gdansk', day)?.skill ?? 1
    expect(hired.player.gold).toBe(withWarehouse().player.gold - STEWARDS[skill].wage * 10)
    expect(stewardIn(hired.estate, 'gdansk')?.toBank).toBe(true)
    expect(hireSteward({ ...hired, market, portId: 'gdansk', day })).toEqual({
      ok: false,
      error: 'already-hired',
    })
    expect(stewardIn(dismissSteward(hired.estate, 'gdansk'), 'gdansk')).toBeUndefined()
  })

  it('stops feeding a workshop whose output lies unsold, and starts again when it sells', () => {
    const owned = buyWorkshop({ ...withWarehouse(), portId: 'gdansk', workshopId: 'distillery' })
    if (!owned.ok) throw new Error(owned.error)
    const bought = (brandy: number, brandyOrder: Steward['orders']['brandy']) => {
      const warehouse = owned.estate.warehouses.gdansk
      if (!warehouse) throw new Error('no warehouse')
      const estate: Estate = {
        ...owned.estate,
        warehouses: { gdansk: { ...warehouse, brandy: addToLot(warehouse.brandy, brandy, 0) } },
      }
      const orders: Steward['orders'] = {
        grain: { mode: 'buy', price: 20, keep: 100 },
        ...(brandyOrder && { brandy: brandyOrder }),
      }
      const bank = { ...createBank(), deposit: 5000 }
      const day = runStewards(placed(estate, steward(orders)), createMarket(), bank, 1)
      return stewardIn(day.estate, 'gdansk')?.last?.bought.length
    }
    const tooDear = { mode: 'sell', price: 1000, keep: 0 } as const
    expect(bought(49, tooDear)).toBe(1)
    expect(bought(50, tooDear)).toBe(0)
    // Goods kept on purpose, or never offered for sale, are no unsold heap.
    expect(bought(50, { ...tooDear, keep: 40 })).toBe(1)
    expect(bought(150, undefined)).toBe(1)
  })

  it('starts by feeding the workshop and selling its output', () => {
    const owned = buyWorkshop({ ...withWarehouse(), portId: 'gdansk', workshopId: 'distillery' })
    if (!owned.ok) throw new Error(owned.error)
    const orders = defaultOrders(owned.estate, createMarket(), 'gdansk')
    expect(orders.grain).toMatchObject({ mode: 'buy', keep: 100 })
    expect(orders.brandy).toMatchObject({ mode: 'sell', keep: 0 })
  })
})

describe('a steward at work', () => {
  it('buys up to the stock he is told to keep, within the price and the account', () => {
    const { estate } = withWarehouse()
    const order = { mode: 'buy', price: 100, keep: 40 } as const
    const day = runStewards(
      placed(estate, steward({ grain: order })),
      createMarket(),
      { ...createBank(), deposit: 5000 },
      1,
    )
    expect(day.estate.warehouses.gdansk?.grain.quantity).toBe(40)
    expect(day.bank.deposit).toBeLessThan(5000 - STEWARDS[3].wage)
    expect(day.market.gdansk.grain).toBe(createMarket().gdansk.grain - 40)
    const cheap = runStewards(
      placed(estate, steward({ grain: { ...order, price: 1 } })),
      createMarket(),
      { ...createBank(), deposit: 5000 },
      1,
    )
    expect(cheap.estate.warehouses.gdansk?.grain.quantity).toBe(0)
  })

  it('sells the surplus above what he keeps, no more than a day’s limit, and banks the takings', () => {
    const { estate } = withWarehouse()
    const warehouse = estate.warehouses.gdansk
    if (!warehouse) throw new Error('no warehouse')
    const stocked: Estate = {
      ...estate,
      warehouses: { gdansk: { ...warehouse, wine: addToLot(warehouse.wine, 150, 1500) } },
    }
    const order = { mode: 'sell', price: 1, keep: 20 } as const
    const day = runStewards(
      placed(stocked, steward({ wine: order })),
      createMarket(),
      createBank(),
      1,
    )
    expect(day.estate.warehouses.gdansk?.wine.quantity).toBe(150 - STEWARD_SELL_LIMIT)
    const report = stewardIn(day.estate, 'gdansk')?.last
    const takings = report?.sold[0]?.ducats ?? 0
    expect(takings).toBeGreaterThan(0)
    expect(report?.sent).toBe(Math.floor((takings - STEWARDS[3].wage) * (1 - STEWARD_BANK_FEE)))
    expect(day.bank.deposit).toBe(report?.sent)
  })

  it('keeps up with a big workshop: sells all it makes while the price holds', () => {
    // Owner's report: an L3 distillery makes 20 brandy a day; a 15-a-day cap let it pile up.
    const owned = buyWorkshop({ ...withWarehouse(), portId: 'gdansk', workshopId: 'distillery' })
    if (!owned.ok) throw new Error(owned.error)
    const warehouse = owned.estate.warehouses.gdansk
    if (!warehouse) throw new Error('no warehouse')
    const estate: Estate = {
      ...owned.estate,
      workshopLevels: { distillery: 3 },
      warehouseLevels: { gdansk: 3 },
      warehouses: { gdansk: { ...warehouse, brandy: addToLot(warehouse.brandy, 150, 0) } },
    }
    expect(stewardSellLimit(estate, 'gdansk', 'brandy')).toBe(20)
    expect(stewardSellLimit(estate, 'gdansk', 'brandy', 0.2)).toBe(24)
    expect(stewardSellLimit(estate, 'gdansk', 'wine')).toBe(STEWARD_SELL_LIMIT)
    const market = createMarket()
    const price = unitSellPrice(market, 'gdansk', 'brandy')
    const order = { mode: 'sell', price: price - 3, keep: 100 } as const
    const day = runStewards(placed(estate, steward({ brandy: order })), market, createBank(), 1)
    expect(day.estate.warehouses.gdansk?.brandy.quantity).toBe(130)
    // Below his floor he does not sell at all.
    const high = { ...order, price: price + 1 }
    const idle = runStewards(placed(estate, steward({ brandy: high })), market, createBank(), 1)
    expect(idle.estate.warehouses.gdansk?.brandy.quantity).toBe(150)
  })

  it('a light-fingered clerk keeps a share of the takings', () => {
    const { estate } = withWarehouse()
    const warehouse = estate.warehouses.gdansk
    if (!warehouse) throw new Error('no warehouse')
    const stocked: Estate = {
      ...estate,
      warehouses: { gdansk: { ...warehouse, wine: addToLot(warehouse.wine, 30, 300) } },
    }
    const order = { wine: { mode: 'sell', price: 1, keep: 0 } } as const
    const honest = runStewards(placed(stocked, steward(order)), createMarket(), createBank(), 1)
    const clerk = runStewards(
      placed(stocked, { ...steward(order), skill: 1 }),
      createMarket(),
      createBank(),
      1,
    )
    const sold = (e: Estate) => stewardIn(e, 'gdansk')?.last?.sold[0]?.ducats ?? 0
    expect(sold(clerk.estate)).toBeLessThan(sold(honest.estate))
  })

  it('pays himself from the till, then the bank, and leaves when both are empty', () => {
    const house = buyHouse({ ...withWarehouse(), portId: 'gdansk', reputation: {} })
    if (!house.ok) throw new Error(house.error)
    const estate: Estate = {
      ...house.estate,
      holdings: { gdansk: { ...holdingIn(house.estate, 'gdansk'), till: 100 } },
    }
    const kept = runStewards(placed(estate, steward({}, false)), createMarket(), createBank(), 1)
    expect(holdingIn(kept.estate, 'gdansk').till).toBe(100 - STEWARDS[3].wage)
    const broke = runStewards(
      placed(withWarehouse().estate, steward({})),
      createMarket(),
      createBank(),
      1,
    )
    expect(broke.quit).toEqual(['gdansk'])
    expect(stewardIn(broke.estate, 'gdansk')).toBeUndefined()
  })

  it('orders can be changed and removed', () => {
    const estate = placed(withWarehouse().estate, steward({}))
    const set = setStandingOrder(estate, 'gdansk', 'grain', { mode: 'buy', price: 12.4, keep: -3 })
    expect(stewardIn(set, 'gdansk')?.orders.grain).toEqual({ mode: 'buy', price: 12, keep: 0 })
    expect(
      stewardIn(setStandingOrder(set, 'gdansk', 'grain', undefined), 'gdansk')?.orders.grain,
    ).toBeUndefined()
  })
})

describe('in the game', () => {
  it('a steward hired in port earns his keep the next day', () => {
    const start = createGame(5, { captainName: 'Тест', shipName: 'Тест', startPort: 'gdansk' })
    const day = dayWithSteward('gdansk')
    const game = { ...start, day, player: { ...start.player, gold: 20_000 } }
    const bought = buyWarehouse({ estate: game.estate, player: game.player, portId: 'gdansk' })
    if (!bought.ok) throw new Error(bought.error)
    const hired = hireStewardHere({ ...game, estate: bought.estate, player: bought.player })
    if (!hired.ok) throw new Error(hired.error)
    const withMoney = { ...hired.state, bank: { ...createBank(), deposit: 1000 } }
    const next = passDay(withMoney).state
    expect(stewardIn(next.estate, 'gdansk')?.last?.day).toBe(day + 1)
  })
})
