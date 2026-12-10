import { describe, expect, it } from 'vitest'
import { WAREHOUSE_LEVELS, WAREHOUSE_UPKEEP_PER_LEVEL } from '../src/data/workshops.ts'
import {
  buyWarehouse,
  buyWorkshop,
  createEstate,
  nextWarehousePrice,
  payWarehouseUpkeep,
  storeGoods,
  upgradeWarehouse,
  warehouseCapacityIn,
  warehouseLevelIn,
  warehouseUpkeep,
  type EstateResult,
} from '../src/engine/production.ts'
import { addToLot, createPlayer, type Player } from '../src/engine/trade.ts'
import { buyWarehouseHere, createGame, passDay } from '../src/state/game.ts'

const expectOk = <E>(result: EstateResult<E>) => {
  if (!result.ok) throw new Error(`failed: ${String(result.error)}`)
  return result
}

const player = (gold: number): Player => ({ ...createPlayer(), gold })

describe('warehouses in any port', () => {
  it('sells a first-level warehouse where there is no workshop', () => {
    const { estate, player: after } = expectOk(
      buyWarehouse({ estate: createEstate(), player: player(1000), portId: 'bergen' }),
    )
    expect(warehouseLevelIn(estate, 'bergen')).toBe(1)
    expect(warehouseCapacityIn(estate, 'bergen')).toBe(WAREHOUSE_LEVELS[0].capacity)
    expect(after.gold).toBe(1000 - WAREHOUSE_LEVELS[0].price)
  })

  it('refuses a second warehouse in the same port and a buyer who is short', () => {
    const { estate, player: after } = expectOk(
      buyWarehouse({ estate: createEstate(), player: player(5000), portId: 'bergen' }),
    )
    expect(buyWarehouse({ estate, player: after, portId: 'bergen' })).toEqual({
      ok: false,
      error: 'already-owned',
    })
    expect(buyWarehouse({ estate: createEstate(), player: player(10), portId: 'bergen' })).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
  })

  it('extends level by level up to the largest', () => {
    let deal = expectOk(
      buyWarehouse({ estate: createEstate(), player: player(10_000), portId: 'venice' }),
    )
    for (const level of WAREHOUSE_LEVELS.slice(1)) {
      expect(nextWarehousePrice(deal.estate, 'venice')).toBe(level.price)
      deal = expectOk(upgradeWarehouse({ ...deal, portId: 'venice' }))
      expect(warehouseCapacityIn(deal.estate, 'venice')).toBe(level.capacity)
    }
    expect(nextWarehousePrice(deal.estate, 'venice')).toBeUndefined()
    expect(upgradeWarehouse({ ...deal, portId: 'venice' })).toEqual({
      ok: false,
      error: 'max-level',
    })
    const spent = WAREHOUSE_LEVELS.reduce((sum, each) => sum + each.price, 0)
    expect(deal.player.gold).toBe(10_000 - spent)
  })

  it('cannot extend a warehouse the player does not have', () => {
    expect(
      upgradeWarehouse({ estate: createEstate(), player: player(9999), portId: 'london' }),
    ).toEqual({ ok: false, error: 'no-warehouse' })
  })

  it('keeps the warehouse level when a workshop is bought in the same port', () => {
    const bought = expectOk(
      buyWarehouse({ estate: createEstate(), player: player(10_000), portId: 'gdansk' }),
    )
    const bigger = expectOk(upgradeWarehouse({ ...bought, portId: 'gdansk' }))
    const { estate } = expectOk(
      buyWorkshop({ ...bigger, portId: 'gdansk', workshopId: 'distillery' }),
    )
    expect(warehouseLevelIn(estate, 'gdansk')).toBe(2)
  })

  it('a workshop warehouse from an old save counts as level 1', () => {
    const { estate } = expectOk(
      buyWorkshop({
        estate: createEstate(),
        player: player(10_000),
        portId: 'gdansk',
        workshopId: 'distillery',
      }),
    )
    const { warehouseLevels: _gone, ...old } = estate
    expect(warehouseLevelIn(old, 'gdansk')).toBe(1)
  })

  it('stores up to the extended capacity', () => {
    const bought = expectOk(
      buyWarehouse({ estate: createEstate(), player: player(10_000), portId: 'lisbon' }),
    )
    const { estate } = expectOk(upgradeWarehouse({ ...bought, portId: 'lisbon' }))
    const loaded: Player = {
      ...bought.player,
      holdCapacity: 1000,
      cargo: { ...bought.player.cargo, wine: addToLot(bought.player.cargo.wine, 400, 4000) },
    }
    expect(
      storeGoods({ estate, player: loaded, portId: 'lisbon', goodId: 'wine', quantity: 400 }).ok,
    ).toBe(true)
    expect(
      storeGoods({ estate, player: loaded, portId: 'lisbon', goodId: 'wine', quantity: 401 }).ok,
    ).toBe(false)
  })

  it('charges upkeep per level every day, never below an empty purse', () => {
    const one = expectOk(
      buyWarehouse({ estate: createEstate(), player: player(10_000), portId: 'lisbon' }),
    )
    const two = expectOk(upgradeWarehouse({ ...one, portId: 'lisbon' }))
    const three = expectOk(buyWarehouse({ ...two, portId: 'genoa' }))
    expect(warehouseUpkeep(three.estate)).toBe(3 * WAREHOUSE_UPKEEP_PER_LEVEL)
    expect(payWarehouseUpkeep(three.estate, player(100)).gold).toBe(
      100 - 3 * WAREHOUSE_UPKEEP_PER_LEVEL,
    )
    expect(payWarehouseUpkeep(three.estate, player(1)).gold).toBe(0)
  })

  it('the day takes the warehouse keep from the purse', () => {
    const game = createGame(7, undefined)
    const bought = buyWarehouseHere(game)
    if (!bought.ok) throw new Error(bought.error)
    const plain = passDay(game).state.player.gold
    const kept = passDay(bought.state).state.player.gold
    expect(plain - kept).toBe(WAREHOUSE_LEVELS[0].price + WAREHOUSE_UPKEEP_PER_LEVEL)
  })
})
