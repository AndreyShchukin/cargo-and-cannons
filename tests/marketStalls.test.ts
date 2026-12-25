import { describe, expect, it } from 'vitest'
import { GOOD_IDS } from '../src/data/goods.ts'
import { quoteBuy, quoteSell } from '../src/engine/trade.ts'
import { buyGoods, createGame, termsIn, type GameState } from '../src/state/game.ts'
import {
  clampDeal, lotsFrom, pileOf, priceMood, stockLevelOf, takeBack,
} from '../src/ui/market/marketRules.ts'
import { crierLines, merchantLine } from '../src/ui/market/merchantText.ts'
import { stallViewOf } from '../src/ui/market/stallView.ts'

const start = createGame(7, { startPort: 'lisbon' })
const game: GameState = { ...start, player: { ...start.player, gold: 20_000 } }

describe('the bargaining table', () => {
  it('never holds more than can be bought or sold', () => {
    const limits = { buy: 51, sell: 18 }
    expect(clampDeal(100, limits)).toBe(51)
    expect(clampDeal(-100, limits)).toBe(-18)
    expect(Object.is(clampDeal(-5, { buy: 5, sell: 0 }), 0)).toBe(true)
  })

  it('takes lots back without turning a purchase into a sale', () => {
    expect(takeBack(21, 10)).toBe(11)
    expect(takeBack(3, 10)).toBe(0)
    expect(takeBack(-21, 10)).toBe(-11)
    expect(Object.is(takeBack(-3, 10), 0)).toBe(true)
  })

  it('offers only lots the pile holds, and the whole of it when no lot is just that', () => {
    expect(lotsFrom(0)).toEqual([])
    expect(lotsFrom(1).map(({ size }) => size)).toEqual([1])
    expect(lotsFrom(7).map(({ size }) => size)).toEqual([1, 7])
    expect(lotsFrom(10).map(({ size }) => size)).toEqual([1, 10])
    expect(lotsFrom(437).map(({ size }) => size)).toEqual([1, 10, 100, 437])
  })

  it('shows every unit on the table, bought or sold', () => {
    for (const deal of [1, 10, 99, 437, 2005, -18, -640]) {
      const units = pileOf(deal).reduce((sum, { size, count }) => sum + size * count, 0)
      expect(units).toBe(Math.abs(deal))
    }
  })
})

describe('a stall', () => {
  it('marks stock and price as the market cards did', () => {
    expect([0, 40, 100, 200].map((stock) => stockLevelOf(stock, 100))).toEqual([0, 1, 2, 3])
    expect([80, 100, 130].map((price) => priceMood(price, 100))).toEqual(['cheap', 'usual', 'dear'])
  })

  it('quotes exactly what the engine charges and pays', () => {
    const bought = buyGoods(game, 'wine', 20)
    if (!bought.ok) throw new Error(bought.error)
    const terms = termsIn(game, 'lisbon')
    const before = stallViewOf(game, 'lisbon', 'wine', 'hold')
    expect(before.quote(20)).toBe(game.player.gold - bought.state.player.gold)
    expect(before.quote(20)).toBe(quoteBuy(game.market, 'lisbon', 'wine', 20, terms))
    const after = stallViewOf(bought.state, 'lisbon', 'wine', 'hold')
    expect(after.limits.sell).toBe(20)
    expect(after.quote(-20)).toBe(quoteSell(bought.state.market, 'lisbon', 'wine', 20, terms))
    expect(after.quote(0)).toBe(0)
  })

  it('always has something for the merchant and the crier to say', () => {
    for (const goodId of GOOD_IDS)
      for (const deal of [0, 1])
        expect(merchantLine(stallViewOf(game, 'lisbon', goodId, 'hold'), deal)).not.toBe('')
    expect(crierLines(game, 'lisbon').length).toBeGreaterThan(1)
  })
})
