import { describe, expect, it } from 'vitest'
import {
  HOUSE_PRICES,
  MANOR_PRICE,
  MANORS,
  MAX_HOUSES_PER_PORT,
  houseRent,
  manorYield,
} from '../src/data/realEstate.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { GOODS } from '../src/data/goods.ts'
import { buyWarehouse, createEstate, produceDay, type Estate } from '../src/engine/production.ts'
import {
  buyHouse,
  buyManor,
  collectRent,
  dailyRent,
  holdingIn,
  tendHoldings,
  type PropertyResult,
} from '../src/engine/realEstate.ts'
import { createPlayer, type Player } from '../src/engine/trade.ts'
import { buyHouseHere, collectRentHere, createGame, passDay } from '../src/state/game.ts'

const expectOk = <E>(result: PropertyResult<E>) => {
  if (!result.ok) throw new Error(`failed: ${String(result.error)}`)
  return result
}

const player = (gold: number): Player => ({ ...createPlayer(), gold })

const friend = { poland: 30, spain: 30 } as const

describe('real estate data', () => {
  it('pays every house back in about 200 days', () => {
    for (const portId of PORT_IDS) {
      const days = HOUSE_PRICES[portId] / houseRent(portId)
      expect(days).toBeGreaterThan(180)
      expect(days).toBeLessThan(220)
    }
  })

  it('every manor grows a raw good the port itself produces', () => {
    for (const portId of PORT_IDS) {
      expect(GOODS[MANORS[portId].good].kind).toBe('raw')
      expect(manorYield(portId)).toBeGreaterThan(0)
    }
    expect(manorYield('gdansk')).toBe(15)
  })
})

describe('houses', () => {
  it('sells up to three houses a town and refuses a hostile captain', () => {
    let deal = { estate: createEstate(), player: player(100_000) }
    for (let i = 0; i < MAX_HOUSES_PER_PORT; i++) {
      deal = expectOk(buyHouse({ ...deal, portId: 'lisbon', reputation: {} }))
    }
    expect(holdingIn(deal.estate, 'lisbon').houses).toBe(3)
    expect(deal.player.gold).toBe(100_000 - 3 * HOUSE_PRICES.lisbon)
    expect(buyHouse({ ...deal, portId: 'lisbon', reputation: {} })).toEqual({
      ok: false,
      error: 'max-houses',
    })
    expect(
      buyHouse({
        estate: createEstate(),
        player: player(9999),
        portId: 'lisbon',
        reputation: { spain: -40 },
      }),
    ).toEqual({ ok: false, error: 'not-trusted' })
    expect(
      buyHouse({ estate: createEstate(), player: player(10), portId: 'lisbon', reputation: {} }),
    ).toEqual({ ok: false, error: 'not-enough-gold' })
  })

  it('rent gathers in the town till and is collected there', () => {
    const one = expectOk(
      buyHouse({
        estate: createEstate(),
        player: player(10_000),
        portId: 'london',
        reputation: {},
      }),
    )
    const two = expectOk(buyHouse({ ...one, portId: 'bergen', reputation: {} }))
    expect(dailyRent(two.estate)).toBe(houseRent('london') + houseRent('bergen'))
    let estate: Estate = two.estate
    for (let day = 0; day < 10; day++) estate = tendHoldings(estate).estate
    expect(holdingIn(estate, 'london').till).toBe(10 * houseRent('london'))
    const taken = collectRent(estate, two.player, 'london')
    expect(taken.collected).toBe(10 * houseRent('london'))
    expect(taken.player.gold).toBe(two.player.gold + taken.collected)
    expect(holdingIn(taken.estate, 'london').till).toBe(0)
    expect(holdingIn(taken.estate, 'bergen').till).toBe(10 * houseRent('bergen'))
  })
})

describe('manors', () => {
  const withWarehouse = (gold = 20_000) => {
    const bought = buyWarehouse({ estate: createEstate(), player: player(gold), portId: 'gdansk' })
    if (!bought.ok) throw new Error(bought.error)
    return bought
  }

  it('needs friendship with the country and a warehouse in the port', () => {
    expect(
      buyManor({
        estate: createEstate(),
        player: player(20_000),
        portId: 'gdansk',
        reputation: {},
      }),
    ).toEqual({ ok: false, error: 'not-friendly' })
    expect(
      buyManor({
        estate: createEstate(),
        player: player(20_000),
        portId: 'gdansk',
        reputation: friend,
      }),
    ).toEqual({ ok: false, error: 'no-warehouse' })
    const deal = expectOk(buyManor({ ...withWarehouse(), portId: 'gdansk', reputation: friend }))
    expect(holdingIn(deal.estate, 'gdansk').hasManor).toBe(true)
    expect(deal.player.gold).toBe(withWarehouse().player.gold - MANOR_PRICE)
    expect(buyManor({ ...deal, portId: 'gdansk', reputation: friend })).toEqual({
      ok: false,
      error: 'already-owned',
    })
  })

  it('sends its harvest to the warehouse every day, until the warehouse is full', () => {
    const deal = expectOk(buyManor({ ...withWarehouse(), portId: 'gdansk', reputation: friend }))
    const day = tendHoldings(deal.estate)
    expect(day.harvest.gdansk).toEqual({ good: 'grain', units: 15 })
    expect(day.estate.warehouses.gdansk?.grain.quantity).toBe(15)
    let estate = day.estate
    for (let i = 0; i < 20; i++) estate = tendHoldings(estate).estate
    expect(estate.warehouses.gdansk?.grain.quantity).toBe(200)
  })

  it('a farmstead keeps a distillery working on its own grain', () => {
    const deal = expectOk(buyManor({ ...withWarehouse(), portId: 'gdansk', reputation: friend }))
    const estate = { ...deal.estate, workshops: ['distillery' as const] }
    const tended = tendHoldings(estate)
    expect(produceDay(tended.estate).made.distillery).toBe(7)
  })
})

describe('in the game', () => {
  it('the day adds rent to the till, and the captain collects it in port', () => {
    const start = createGame(3, undefined)
    const game = { ...start, player: { ...start.player, gold: 5000 } }
    const bought = buyHouseHere(game)
    if (!bought.ok) throw new Error(bought.error)
    const later = passDay(passDay(bought.state).state).state
    const port = game.location.kind === 'port' ? game.location.portId : 'lisbon'
    expect(holdingIn(later.estate, port).till).toBe(2 * houseRent(port))
    const collected = collectRentHere(later)
    if (!collected.ok) throw new Error(collected.error)
    expect(collected.collected).toBe(2 * houseRent(port))
  })
})
