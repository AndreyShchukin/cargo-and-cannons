import { describe, expect, it } from 'vitest'
import { CANNON_PRICE, SHIP_TYPE_IDS, SHIP_TYPES, SHIPYARD_TYPES } from '../src/data/ships.ts'
import { SAILOR_WAGE } from '../src/data/crew.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { xpForLevel } from '../src/engine/career.ts'
import { FRIENDLY_FROM } from '../src/engine/reputation.ts'
import { createRng } from '../src/engine/rng.ts'
import {
  advanceYards,
  buildDays,
  buyCannons,
  dailyUpkeep,
  payUpkeep,
  repairCost,
  repairCostPerPoint,
  repairShip,
  sellCannons,
  buyReadyShip,
  collectOrder,
  createShip,
  createYards,
  orderDeposit,
  placeOrder,
  shipDeal,
  tradeInValue,
} from '../src/engine/shipyard.ts'
import { createPlayer, type Player } from '../src/engine/trade.ts'
import {
  buyGoods,
  buyShipHere,
  collectShipHere,
  createGame,
  orderShipHere,
  passDay,
} from '../src/state/game.ts'

const rich = (gold = 1_000_000): Player => ({ ...createPlayer(), gold })

describe('stowage at the yard', () => {
  it.each([140, 145, 154, 155])('checks %i units against the skilled hold for stock and orders', (quantity) => {
    const base = createGame(7)
    const captain = {
      ...base,
      ship: createShip('flyboat'),
      career: { xp: 100_000, skills: Array<'roomyHold'>(5).fill('roomyHold') },
      player: { ...rich(), holdCapacity: 242 },
      yards: { ...base.yards, lisbon: { ...base.yards.lisbon, stock: ['caravel'] as const } },
    }
    const loaded = buyGoods(captain, 'wine', quantity)
    if (!loaded.ok) throw new Error(loaded.error)
    const ordered = orderShipHere(loaded.state, 'caravel')
    if (!ordered.ok || !ordered.state.order) throw new Error('missing order')
    const ready = { ...ordered.state, day: ordered.state.order.readyDay }
    for (const result of [buyShipHere(loaded.state, 'caravel'), collectShipHere(ready)]) {
      if (quantity > 154) expect(result).toEqual({ ok: false, error: 'cargo-does-not-fit' })
      else {
        if (!result.ok) throw new Error(result.error)
        expect(result.state.player.holdCapacity).toBe(154)
        expect(result.state.player.cargo.wine.quantity).toBe(quantity)
      }
    }
  })
})

describe('the ship catalogue', () => {
  it('sells every ship somewhere and keeps the period proportions', () => {
    const sold = new Set(Object.values(SHIPYARD_TYPES).flat())
    for (const id of SHIP_TYPE_IDS) expect(sold.has(id)).toBe(true)
    const perUnit = (id: keyof typeof SHIP_TYPES) => SHIP_TYPES[id].price / SHIP_TYPES[id].hold
    expect(perUnit('fluyt')).toBeLessThan(perUnit('caravel'))
    expect(perUnit('galleass')).toBeGreaterThan(perUnit('galleon'))
    expect(SHIP_TYPES.galleon.price).toBeLessThan(SHIP_TYPES.carrack.price)
  })
})

describe('the yards', () => {
  it('stock only their own country’s ships and restock in time', () => {
    const rng = createRng(4)
    let yards = createYards(1, rng)
    // Ribeira Grande and Elmina only mend ships: they build none to sell.
    for (const portId of PORT_IDS.filter((port) => SHIPYARD_TYPES[port].length > 0)) {
      const yard = yards[portId]
      expect(yard.stock.length).toBeGreaterThan(0)
      for (const type of yard.stock) expect(SHIPYARD_TYPES[portId]).toContain(type)
    }
    const before = yards.lisbon.restockDay
    yards = advanceYards(yards, before, rng)
    expect(yards.lisbon.restockDay).toBeGreaterThan(before)
  })
})

describe('buying a ship', () => {
  it('trades in the old one at half price and moves the cannons', () => {
    const ship = { ...createShip(), cannons: 2 }
    const deal = shipDeal(ship, 'caravel')
    expect(deal.tradeIn).toBe(SHIP_TYPES.hoy.price / 2)
    expect(deal.cannonsKept).toBe(2)
    expect(deal.due).toBe(SHIP_TYPES.caravel.price - SHIP_TYPES.hoy.price / 2)
  })

  it('pays less for a battered hull', () => {
    expect(tradeInValue({ type: 'hoy', hull: 30, cannons: 0 })).toBe(SHIP_TYPES.hoy.price / 4)
  })

  it('sells back cannons that do not fit the new gun ports', () => {
    const deal = shipDeal({ type: 'galleon', hull: 260, cannons: 30 }, 'caravel')
    expect(deal.cannonsKept).toBe(6)
    expect(deal.cannonsSold).toBe(24)
    expect(deal.cannonRefund).toBe(24 * 100)
  })

  it('needs the ship in stock, the gold, and room for the cargo', () => {
    const yard = { stock: ['caravel'] as const, restockDay: 30 }
    const order = { ship: createShip(), yard, portId: 'lisbon' as const }
    expect(buyReadyShip({ ...order, player: rich(), type: 'galleon' })).toEqual({
      ok: false,
      error: 'not-in-stock',
    })
    expect(buyReadyShip({ ...order, player: rich(100), type: 'caravel' })).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
    const bought = buyReadyShip({ ...order, player: rich(), type: 'caravel' })
    if (!bought.ok) throw new Error(bought.error)
    expect(bought.player.holdCapacity).toBe(SHIP_TYPES.caravel.hold)
    expect(bought.yard.stock).toEqual([])
    const loaded = { ...rich(), holdCapacity: 400 }
    loaded.cargo = { ...loaded.cargo, wine: { quantity: 300, averageCost: 10 } }
    const tooSmall = buyReadyShip({ ...order, player: loaded, type: 'caravel' })
    expect(tooSmall).toEqual({ ok: false, error: 'cargo-does-not-fit' })
  })
})

describe('ordering a ship', () => {
  it('takes a deposit, builds for days, and is collected in the same port', () => {
    const placed = placeOrder({
      player: rich(),
      order: undefined,
      portId: 'genoa',
      type: 'nava',
      day: 5,
    })
    if (!placed.ok) throw new Error(placed.error)
    expect(placed.player.gold).toBe(1_000_000 - orderDeposit('nava'))
    expect(placed.order.readyDay).toBe(5 + buildDays('nava'))
    const again = placeOrder({ ...placed, portId: 'genoa', type: 'nava', day: 5 })
    expect(again).toEqual({ ok: false, error: 'order-pending' })
    const ship = createShip()
    const early = collectOrder({ ...placed, ship, portId: 'genoa', day: 6 })
    expect(early).toEqual({ ok: false, error: 'not-ready' })
    const elsewhere = collectOrder({ ...placed, ship, portId: 'lisbon', day: 99 })
    expect(elsewhere).toEqual({ ok: false, error: 'no-order-here' })
    const collected = collectOrder({ ...placed, ship, portId: 'genoa', day: placed.order.readyDay })
    if (!collected.ok) throw new Error(collected.error)
    expect(collected.ship.type).toBe('nava')
    expect(collected.player.gold).toBe(1_000_000 - SHIP_TYPES.nava.price + tradeInValue(ship))
  })

  it('only takes orders for the yard’s own ships', () => {
    const placed = placeOrder({
      player: rich(),
      order: undefined,
      portId: 'gdansk',
      type: 'galleon',
      day: 1,
    })
    expect(placed).toEqual({ ok: false, error: 'not-sold-here' })
  })
})

describe('the shipyard in the game', () => {
  it('changes speed and hold with the new ship', () => {
    let game = createGame(9)
    game = {
      ...game,
      player: { ...game.player, gold: 100_000 },
      crew: { sailors: SHIP_TYPES.caravel.crew.min },
      yards: { ...game.yards, lisbon: { stock: ['caravel'], restockDay: 50 } },
    }
    const bought = buyShipHere(game, 'caravel')
    if (!bought.ok) throw new Error(bought.error)
    expect(bought.state.shipSpeed).toBe(SHIP_TYPES.caravel.speed)
    expect(bought.state.player.holdCapacity).toBe(SHIP_TYPES.caravel.hold)
    const traded = buyGoods(bought.state, 'wine', 120)
    expect(traded.ok).toBe(true)
  })

  it('builds an order while the days pass', () => {
    let game = createGame(9)
    // A galleon asks a captain-general (level 30) and the crown's patent.
    game = {
      ...game,
      player: { ...game.player, gold: 100_000 },
      career: { ...game.career, xp: xpForLevel(30) },
      reputation: { ...game.reputation, [PORT_STATE.lisbon]: FRIENDLY_FROM },
    }
    const ordered = orderShipHere(game, 'galleon')
    if (!ordered.ok) throw new Error(ordered.error)
    game = ordered.state
    expect(collectShipHere(game)).toEqual({ ok: false, error: 'not-ready' })
    for (let day = 0; day < buildDays('galleon'); day++) game = passDay(game).state
    const collected = collectShipHere(game)
    if (!collected.ok) throw new Error(collected.error)
    expect(collected.state.ship.type).toBe('galleon')
    expect(collected.state.order).toBeUndefined()
  })
})

describe('cannons, repairs and upkeep', () => {
  it('fills gun ports, never the hold, and sells back at half price', () => {
    const player = rich(1000)
    const ship = createShip('caravel')
    const bought = buyCannons(player, ship, 4)
    if (!bought.ok) throw new Error(bought.error)
    expect(bought.ship.cannons).toBe(4)
    expect(bought.player.holdCapacity).toBe(player.holdCapacity)
    expect(bought.player.gold).toBe(1000 - 4 * CANNON_PRICE)
    expect(buyCannons(bought.player, bought.ship, 3)).toEqual({
      ok: false,
      error: 'no-free-gun-ports',
    })
    const sold = sellCannons(bought.player, bought.ship, 2)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.player.gold).toBe(bought.player.gold + CANNON_PRICE)
    expect(sellCannons(sold.player, sold.ship, 5)).toEqual({
      ok: false,
      error: 'not-enough-cannons',
    })
  })

  it('repairs a quarter of the price for a whole hull, or what the purse allows', () => {
    const wreck = { type: 'galleon' as const, hull: 0, cannons: 0 }
    expect(repairCost(wreck)).toBe(Math.ceil(SHIP_TYPES.galleon.price / 4))
    const partial = repairShip(rich(1000), wreck)
    if (!partial.ok) throw new Error(partial.error)
    expect(partial.ship.hull).toBeGreaterThan(0)
    expect(partial.ship.hull).toBeLessThan(SHIP_TYPES.galleon.hull)
    expect(partial.player.gold).toBeGreaterThanOrEqual(0)
    expect(repairShip(rich(), createShip())).toEqual({ ok: false, error: 'hull-sound' })
  })

  it('mends a part of the hull at the same price per point', () => {
    const holed = { type: 'galleon' as const, hull: 200, cannons: 0 }
    const part = repairShip(rich(), holed, 1, 26)
    if (!part.ok) throw new Error(part.error)
    expect(part.ship.hull).toBe(226)
    expect(rich().gold - part.player.gold).toBe(Math.ceil(26 * repairCostPerPoint('galleon')))
    const rest = repairShip(rich(), { ...holed, hull: 250 }, 1, 26)
    if (!rest.ok) throw new Error(rest.error)
    expect(rest.ship.hull).toBe(SHIP_TYPES.galleon.hull)
  })

  it('charges upkeep every day and wears the hull when the purse is empty', () => {
    const ship = createShip('galleon')
    const paid = payUpkeep(rich(1000), ship)
    expect(paid.player.gold).toBe(1000 - dailyUpkeep('galleon'))
    const broke = payUpkeep(rich(0), ship)
    expect(broke.ship.hull).toBe(SHIP_TYPES.galleon.hull - 1)
    const game = createGame(3)
    const wages = game.crew.sailors * SAILOR_WAGE
    expect(passDay(game).state.player.gold).toBe(game.player.gold - dailyUpkeep('hoy') - wages)
  })
})
