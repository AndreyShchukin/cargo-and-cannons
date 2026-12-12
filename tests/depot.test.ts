import { describe, expect, it } from 'vitest'
import {
  buyGoods,
  buyGoodsToStore,
  buyWarehouseHere,
  createGame,
  dockedPort,
  sellGoodsFromStore,
  termsIn,
  type GameState,
} from '../src/state/game.ts'
import { porterage, quoteBuyToDepot } from '../src/engine/depot.ts'
import { warehouseIn } from '../src/engine/production.ts'
import { quoteBuy, totalUnits } from '../src/engine/trade.ts'

const withWarehouse = (gold = 20_000): GameState => {
  const base = createGame(4)
  const rich = { ...base, player: { ...base.player, gold } }
  const bought = buyWarehouseHere(rich)
  if (!bought.ok) throw new Error(bought.error)
  return bought.state
}

describe('buying straight into the warehouse', () => {
  it('fills the warehouse, not the hold, and the porters take 3%', () => {
    const game = withWarehouse()
    const portId = dockedPort(game)!
    const goods = quoteBuy(game.market, portId, 'grain', 40, termsIn(game, portId))
    const outcome = buyGoodsToStore(game, 'grain', 40)
    if (!outcome.ok) throw new Error(outcome.error)
    expect(outcome.fee).toBe(porterage(goods))
    expect(outcome.fee).toBe(Math.max(1, Math.ceil(goods * 0.03)))
    expect(outcome.total).toBe(goods + outcome.fee)
    expect(outcome.state.player.gold).toBe(game.player.gold - outcome.total)
    expect(totalUnits(outcome.state.player.cargo)).toBe(0)
    const lot = warehouseIn(outcome.state.estate, portId)!.grain
    expect(lot.quantity).toBe(40)
    expect(lot.averageCost * 40).toBeCloseTo(outcome.total)
  })

  it('ignores a full hold but stops at the warehouse walls', () => {
    const game = withWarehouse(1_000_000)
    const fullHold = { ...game, player: { ...game.player, holdCapacity: 0 } }
    expect(buyGoods(fullHold, 'grain', 1).ok).toBe(false)
    expect(buyGoodsToStore(fullHold, 'grain', 1).ok).toBe(true)
    const tooMany = buyGoodsToStore(fullHold, 'grain', 100_000)
    expect(tooMany.ok).toBe(false)
  })

  it('counts the porters when checking the purse', () => {
    const game = withWarehouse()
    const portId = dockedPort(game)!
    const goodsOnly = quoteBuy(game.market, portId, 'grain', 10, termsIn(game, portId))
    const short = { ...game, player: { ...game.player, gold: goodsOnly } }
    expect(buyGoodsToStore(short, 'grain', 10)).toEqual({ ok: false, error: 'not-enough-gold' })
    const enough = {
      ...game,
      player: { ...game.player, gold: quoteBuyToDepot(game.market, portId, 'grain', 10, termsIn(game, portId)) },
    }
    expect(buyGoodsToStore(enough, 'grain', 10).ok).toBe(true)
  })

  it('needs a warehouse in this port', () => {
    expect(buyGoodsToStore(createGame(4), 'grain', 1)).toEqual({ ok: false, error: 'no-warehouse' })
  })
})

describe('selling straight from the warehouse', () => {
  it('pays out less the porters and empties the warehouse lot', () => {
    const bought = buyGoodsToStore(withWarehouse(), 'grain', 20)
    if (!bought.ok) throw new Error(bought.error)
    const sold = sellGoodsFromStore(bought.state, 'grain', 20)
    if (!sold.ok) throw new Error(sold.error)
    const portId = dockedPort(sold.state)!
    expect(warehouseIn(sold.state.estate, portId)!.grain.quantity).toBe(0)
    expect(sold.state.player.gold).toBe(bought.state.player.gold + sold.total)
    expect(sold.profit).toBeLessThan(0)
    expect(sellGoodsFromStore(sold.state, 'grain', 1)).toEqual({
      ok: false,
      error: 'not-enough-stored',
    })
  })
})
