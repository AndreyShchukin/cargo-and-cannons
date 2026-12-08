import { describe, expect, it } from 'vitest'
import { STARTING_GOLD } from '../src/data/player.ts'
import { createMarket } from '../src/engine/market.ts'
import { quoteBuy } from '../src/engine/trade.ts'
import {
  GAME_STATE_VERSION,
  STARTING_PORT,
  advanceDay,
  buyGoods,
  createGame,
  moveToPort,
  sellGoods,
  type TradeOutcome,
} from '../src/state/game.ts'

const expectOk = (outcome: TradeOutcome) => {
  if (!outcome.ok) throw new Error(`trade failed: ${outcome.error}`)
  return outcome
}

describe('createGame', () => {
  it('starts on day 1 in the starting port with a fresh market and player', () => {
    const game = createGame(1)
    expect(game.version).toBe(GAME_STATE_VERSION)
    expect(game.day).toBe(1)
    expect(game.portId).toBe(STARTING_PORT)
    expect(game.market).toEqual(createMarket())
    expect(game.player.gold).toBe(STARTING_GOLD)
  })

  it('survives a JSON round trip unchanged', () => {
    const game = advanceDay(createGame(5))
    expect(JSON.parse(JSON.stringify(game))).toEqual(game)
  })
})

describe('buyGoods and sellGoods', () => {
  it('trade in the current port', () => {
    const game = moveToPort(createGame(1), 'gdansk')
    const expected = quoteBuy(game.market, 'gdansk', 'grain', 10)
    const bought = expectOk(buyGoods(game, 'grain', 10))
    expect(bought.total).toBe(expected)
    expect(bought.state.market.gdansk.grain).toBe(game.market.gdansk.grain - 10)
    expect(bought.state.market.lisbon.grain).toBe(game.market.lisbon.grain)
  })

  it('carry goods to another port and sell them there', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 10))
    const sold = expectOk(sellGoods(moveToPort(bought.state, 'gdansk'), 'wine', 10))
    expect(sold.profit).toBeGreaterThan(0)
    expect(sold.state.player.cargo.wine.quantity).toBe(0)
  })

  it('pass trade errors through', () => {
    expect(sellGoods(createGame(1), 'wine', 1)).toEqual({ ok: false, error: 'not-enough-cargo' })
  })
})

describe('advanceDay', () => {
  it('moves the day forward and lets drained stock recover', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 30))
    const next = advanceDay(bought.state)
    expect(next.day).toBe(2)
    expect(next.market.lisbon.wine).toBeGreaterThan(bought.state.market.lisbon.wine)
    expect(next.rngState).not.toBe(bought.state.rngState)
  })

  it('is deterministic for the same seed and actions', () => {
    const run = (seed: number) =>
      advanceDay(advanceDay(expectOk(buyGoods(createGame(seed), 'wine', 30)).state))
    expect(run(9)).toEqual(run(9))
    expect(run(9)).not.toEqual(run(10))
  })
})
