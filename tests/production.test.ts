import { describe, expect, it } from 'vitest'
import { GOODS } from '../src/data/goods.ts'
import { PORTS } from '../src/data/ports.ts'
import { WAREHOUSE_CAPACITY, WORKSHOPS, workshopsIn } from '../src/data/workshops.ts'
import {
  addReports,
  buyWorkshop,
  createEstate,
  daysOfInputLeft,
  freeWarehouseSpace,
  paybackDays,
  produceDay,
  storeGoods,
  takeGoods,
  type Estate,
  type EstateResult,
} from '../src/engine/production.ts'
import { createMarket } from '../src/engine/market.ts'
import { addToLot, createPlayer, emptyCargo, type Cargo, type Player } from '../src/engine/trade.ts'

const expectOk = <E>(result: EstateResult<E>) => {
  if (!result.ok) throw new Error(`failed: ${String(result.error)}`)
  return result
}

const richPlayer = (): Player => ({ ...createPlayer(), gold: 10_000 })

const withCargo = (player: Player, cargo: Partial<Cargo>): Player => ({
  ...player,
  cargo: { ...player.cargo, ...cargo },
})

const ownDistillery = (): { estate: Estate; player: Player } =>
  expectOk(
    buyWorkshop({
      estate: createEstate(),
      player: richPlayer(),
      portId: 'gdansk',
      workshopId: 'distillery',
    }),
  )

const withGrain = (grain: number, averageCost = 5): Estate => {
  const { estate } = ownDistillery()
  const warehouse = emptyCargo()
  return {
    ...estate,
    warehouses: {
      gdansk: { ...warehouse, grain: addToLot(warehouse.grain, grain, grain * averageCost) },
    },
  }
}

describe('workshop data', () => {
  it('turns a raw good into a crafted one in a real port', () => {
    for (const workshop of Object.values(WORKSHOPS)) {
      expect(GOODS[workshop.inputs[0].goodId].kind).toBe('raw')
      expect(GOODS[workshop.output].kind).toBe('crafted')
      expect(PORTS[workshop.portId]).toBeDefined()
      expect(workshopsIn(workshop.portId)).toContainEqual(workshop)
    }
  })
})

describe('buyWorkshop', () => {
  it('takes the price and brings an empty warehouse', () => {
    const { estate, player } = ownDistillery()
    expect(player.gold).toBe(10_000 - WORKSHOPS.distillery.price)
    expect(estate.workshops).toEqual(['distillery'])
    expect(estate.warehouses.gdansk).toEqual(emptyCargo())
  })

  it('works only in the workshop’s own port', () => {
    const order = {
      estate: createEstate(),
      player: richPlayer(),
      workshopId: 'distillery',
    } as const
    expect(buyWorkshop({ ...order, portId: 'lisbon' })).toEqual({ ok: false, error: 'wrong-port' })
  })

  it('cannot buy the same workshop twice', () => {
    const owned = ownDistillery()
    const again = buyWorkshop({ ...owned, portId: 'gdansk', workshopId: 'distillery' })
    expect(again).toEqual({ ok: false, error: 'already-owned' })
  })

  it('needs enough gold', () => {
    const result = buyWorkshop({
      estate: createEstate(),
      player: createPlayer(),
      portId: 'madeira',
      workshopId: 'sugarMill',
    })
    expect(result).toEqual({ ok: false, error: 'not-enough-gold' })
  })
})

describe('storeGoods and takeGoods', () => {
  const grainLot = addToLot(emptyCargo().grain, 50, 250)

  it('moves goods from the hold to the warehouse and back, keeping their cost', () => {
    const owned = ownDistillery()
    const player = withCargo(owned.player, { grain: grainLot })
    const order = { estate: owned.estate, player, portId: 'gdansk', goodId: 'grain' } as const
    const stored = expectOk(storeGoods({ ...order, quantity: 30 }))
    expect(stored.player.cargo.grain.quantity).toBe(20)
    expect(stored.estate.warehouses.gdansk?.grain).toEqual({ quantity: 30, averageCost: 5 })

    const taken = expectOk(takeGoods({ ...order, ...stored, quantity: 10 }))
    expect(taken.player.cargo.grain).toEqual({ quantity: 30, averageCost: 5 })
    expect(taken.estate.warehouses.gdansk?.grain.quantity).toBe(20)
  })

  it('refuses without a warehouse in this port', () => {
    const player = withCargo(createPlayer(), { grain: grainLot })
    const order = {
      estate: createEstate(),
      player,
      portId: 'gdansk',
      goodId: 'grain',
      quantity: 1,
    } as const
    expect(storeGoods(order)).toEqual({ ok: false, error: 'no-warehouse' })
    expect(takeGoods(order)).toEqual({ ok: false, error: 'no-warehouse' })
  })

  it('refuses more than the hold, the warehouse or the free space allow', () => {
    const owned = ownDistillery()
    const order = { ...owned, portId: 'gdansk', goodId: 'grain' } as const
    expect(storeGoods({ ...order, quantity: 0 })).toEqual({ ok: false, error: 'invalid-quantity' })
    expect(storeGoods({ ...order, quantity: 1 })).toEqual({ ok: false, error: 'not-enough-cargo' })
    expect(takeGoods({ ...order, quantity: 1 })).toEqual({ ok: false, error: 'not-enough-stored' })

    const full = withGrain(WAREHOUSE_CAPACITY)
    const loaded = withCargo(owned.player, { grain: grainLot })
    expect(storeGoods({ ...order, estate: full, player: loaded, quantity: 1 })).toEqual({
      ok: false,
      error: 'not-enough-warehouse-space',
    })
    const fullHold = withCargo(owned.player, { wood: addToLot(emptyCargo().wood, 100, 0) })
    expect(takeGoods({ ...order, estate: full, player: fullHold, quantity: 1 })).toEqual({
      ok: false,
      error: 'not-enough-hold-space',
    })
  })
})

describe('produceDay', () => {
  it('turns input into output at the daily rate, carrying the input cost over', () => {
    const { estate, made } = produceDay(withGrain(100, 5))
    const warehouse = estate.warehouses.gdansk
    expect(made).toEqual({ distillery: 10 })
    expect(warehouse?.grain.quantity).toBe(80)
    expect(warehouse?.brandy).toEqual({ quantity: 10, averageCost: 10 })
  })

  it('makes less on the last short day and nothing without input', () => {
    const short = produceDay(withGrain(7))
    expect(short.made).toEqual({ distillery: 3 })
    expect(short.estate.warehouses.gdansk?.grain.quantity).toBe(1)
    expect(produceDay(short.estate).made).toEqual({})
  })

  it('frees warehouse space as it works, since input outweighs output', () => {
    const full = withGrain(WAREHOUSE_CAPACITY)
    const warehouse = produceDay(full).estate.warehouses.gdansk
    expect(warehouse && freeWarehouseSpace(warehouse)).toBe(10)
  })

  it('does nothing for a player without workshops', () => {
    expect(produceDay(createEstate())).toEqual({ estate: createEstate(), made: {} })
  })
})

describe('daysOfInputLeft', () => {
  it('counts a short last day as a day', () => {
    const days = (grain: number) => {
      const warehouse = withGrain(grain).warehouses.gdansk
      return warehouse ? daysOfInputLeft(WORKSHOPS.distillery, warehouse) : -1
    }
    expect(days(0)).toBe(0)
    expect(days(1)).toBe(0)
    expect(days(20)).toBe(1)
    expect(days(22)).toBe(2)
    expect(days(WAREHOUSE_CAPACITY)).toBe(10)
  })
})

describe('addReports', () => {
  it('sums units per workshop', () => {
    expect(addReports({ distillery: 10 }, { distillery: 4, sugarMill: 10 })).toEqual({
      distillery: 14,
      sugarMill: 10,
    })
  })
})

describe('paybackDays', () => {
  it('pays back both starting workshops within 5–10 days at starting prices', () => {
    const market = createMarket()
    for (const workshop of [WORKSHOPS.distillery, WORKSHOPS.sugarMill]) {
      const days = paybackDays(workshop, market[workshop.portId])
      expect(days).toBeGreaterThanOrEqual(5)
      expect(days).toBeLessThanOrEqual(10)
    }
  })

  it('never pays back when the output is worth less than its input', () => {
    const market = createMarket()
    const glutted = { ...market.gdansk, brandy: 10_000, grain: 1 }
    expect(paybackDays(WORKSHOPS.distillery, glutted)).toBeUndefined()
  })
})
