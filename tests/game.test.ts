import { describe, expect, it } from 'vitest'
import { STARTING_GOLD } from '../src/data/player.ts'
import { createMarket } from '../src/engine/market.ts'
import { quoteBuy } from '../src/engine/trade.ts'
import {
  GAME_STATE_VERSION,
  STARTING_PORT,
  advanceDay,
  buyGoods,
  buyWorkshopHere,
  passDay,
  storeGoodsHere,
  takeGoodsHere,
  type EstateOutcome,
  createGame,
  planVoyage,
  sailTo,
  sellGoods,
  type GameState,
  type SailOutcome,
  type TradeOutcome,
} from '../src/state/game.ts'
import type { PortId } from '../src/data/ports.ts'
import { WORKSHOPS } from '../src/data/workshops.ts'
import { createEstate } from '../src/engine/production.ts'

const expectSailed = (outcome: SailOutcome) => {
  if (!outcome.ok) throw new Error(`sail failed: ${outcome.error}`)
  return outcome
}

const sailed = (state: GameState, to: PortId): GameState => expectSailed(sailTo(state, to)).state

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
    const game = sailed(createGame(1), 'gdansk')
    const expected = quoteBuy(game.market, 'gdansk', 'grain', 10)
    const bought = expectOk(buyGoods(game, 'grain', 10))
    expect(bought.total).toBe(expected)
    expect(bought.state.market.gdansk.grain).toBe(game.market.gdansk.grain - 10)
    expect(bought.state.market.lisbon.grain).toBe(game.market.lisbon.grain)
  })

  it('carry goods to another port and sell them there', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 10))
    const sold = expectOk(sellGoods(sailed(bought.state, 'gdansk'), 'wine', 10))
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

describe('sailTo', () => {
  it('takes the planned number of days and arrives in the destination', () => {
    const game = createGame(3)
    const { days } = planVoyage(game, 'madeira')
    const { state, voyage } = expectSailed(sailTo(game, 'madeira'))
    expect(voyage.days).toBe(days)
    expect(state.day).toBe(game.day + days)
    expect(state.portId).toBe('madeira')
  })

  it('lets markets recover while the ship is at sea', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 30)).state
    const there = sailed(bought, 'antwerp')
    expect(there.market.lisbon.wine).toBeGreaterThan(bought.market.lisbon.wine)
  })

  it('remembers the market of the port it left, as it was on departure', () => {
    const bought = expectOk(buyGoods(createGame(1), 'wine', 30)).state
    const there = sailed(bought, 'antwerp')
    expect(there.seenMarkets.lisbon).toEqual({ day: 1, stocks: bought.market.lisbon })
    expect(there.seenMarkets.antwerp).toBeUndefined()
  })

  it('refreshes the memory on every departure', () => {
    const back = sailed(sailed(createGame(1), 'antwerp'), 'lisbon')
    const again = sailed(back, 'antwerp')
    expect(again.seenMarkets.lisbon?.day).toBe(back.day)
    expect(again.seenMarkets.antwerp?.day).toBeLessThan(back.day)
  })

  it('refuses to sail to the port it is in', () => {
    expect(sailTo(createGame(1), 'lisbon')).toEqual({ ok: false, error: 'already-in-port' })
  })
})

describe('workshops in the game', () => {
  const expectDone = <E>(outcome: EstateOutcome<E>): GameState => {
    if (!outcome.ok) throw new Error(`failed: ${String(outcome.error)}`)
    return outcome.state
  }

  /** A rich player in Gdansk who owns the distillery and has 100 grain in the hold. */
  const distilleryOwner = (): GameState => {
    const inGdansk = { ...sailed(createGame(5), 'gdansk') }
    const rich = { ...inGdansk, player: { ...inGdansk.player, gold: 10_000 } }
    const owner = expectDone(buyWorkshopHere(rich, 'distillery'))
    return expectOk(buyGoods(owner, 'grain', 100)).state
  }

  it('starts with no workshops', () => {
    expect(createGame(1).estate).toEqual(createEstate())
  })

  it('buys a workshop only in its own port', () => {
    const rich = { ...createGame(1), player: { ...createGame(1).player, gold: 10_000 } }
    expect(buyWorkshopHere(rich, 'distillery')).toEqual({ ok: false, error: 'wrong-port' })
    const owner = distilleryOwner()
    expect(owner.estate.workshops).toEqual(['distillery'])
    expect(owner.player.gold).toBeLessThan(10_000 - WORKSHOPS.distillery.price)
  })

  it('produces every day the player waits in port', () => {
    const stocked = expectDone(storeGoodsHere(distilleryOwner(), 'grain', 100))
    const { state, made } = passDay(stocked)
    expect(made).toEqual({ distillery: 10 })
    expect(state.estate.warehouses.gdansk?.brandy.quantity).toBe(10)
    const loaded = expectDone(takeGoodsHere(state, 'brandy', 10))
    expect(loaded.player.cargo.brandy.quantity).toBe(10)
  })

  it('keeps producing while the ship is away and reports the total on arrival', () => {
    const stocked = expectDone(storeGoodsHere(distilleryOwner(), 'grain', 100))
    const { state, made, voyage } = expectSailed(sailTo(stocked, 'lisbon'))
    const expected = Math.min(50, voyage.days * WORKSHOPS.distillery.outputPerDay)
    expect(made).toEqual({ distillery: expected })
    expect(state.estate.warehouses.gdansk?.brandy.quantity).toBe(expected)
  })

  it('moves goods only where the player has a warehouse', () => {
    const owner = distilleryOwner()
    const inLisbon = sailed(owner, 'lisbon')
    expect(storeGoodsHere(inLisbon, 'grain', 1)).toEqual({ ok: false, error: 'no-warehouse' })
  })

  it('survives a JSON round trip with workshops', () => {
    const stocked = expectDone(storeGoodsHere(distilleryOwner(), 'grain', 100))
    const state = advanceDay(stocked)
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  })
})
