import { describe, expect, it } from 'vitest'
import { WORKSHOP_LEVELS, rebuildPrice, workshopAtLevel, type WorkshopId } from '../src/data/workshops.ts'
import {
  buyWorkshop,
  createEstate,
  finishRebuilding,
  ownedWorkshop,
  produceDay,
  rebuildDoneDay,
  upgradeWorkshop,
  workshopLevelOf,
  type Estate,
  type EstateResult,
} from '../src/engine/production.ts'
import { addToLot, createPlayer, emptyCargo, type Player } from '../src/engine/trade.ts'

const expectOk = <E>(result: EstateResult<E>) => {
  if (!result.ok) throw new Error(`failed: ${String(result.error)}`)
  return result
}

const ownDistillery = (gold = 20_000) =>
  expectOk(
    buyWorkshop({
      estate: createEstate(),
      player: { ...createPlayer(), gold } satisfies Player,
      portId: 'gdansk',
      workshopId: 'distillery',
    }),
  )

const rebuild = (deal: { estate: Estate; player: Player }, day: number) => {
  const paid = expectOk(
    upgradeWorkshop({ ...deal, portId: 'gdansk', workshopId: 'distillery', day }),
  )
  const done = rebuildDoneDay(paid.estate, 'distillery') ?? -1
  return { ...paid, estate: finishRebuilding(paid.estate, done).estate }
}

const withGrain = (estate: Estate, grain: number): Estate => {
  const warehouse = emptyCargo()
  return {
    ...estate,
    warehouses: { gdansk: { ...warehouse, grain: addToLot(warehouse.grain, grain, grain * 5) } },
  }
}

describe('workshop levels', () => {
  it('makes 10, 15 and 20 a day, and the top level needs less input', () => {
    const recipe = (id: WorkshopId, level: number) => {
      const { outputPerDay, inputs } = workshopAtLevel(id, level)
      return [outputPerDay, ...inputs.map((input) => input.perOutput)]
    }
    expect(recipe('distillery', 1)).toEqual([10, 2])
    expect(recipe('distillery', 2)).toEqual([15, 2])
    expect(recipe('distillery', 3)).toEqual([20, 1.8])
    expect(recipe('sugarMill', 3)).toEqual([20, 0.9])
  })

  it('keeps the old rebuilding prices of the first two workshops', () => {
    for (const id of ['distillery', 'sugarMill'] as const)
      expect([1, 2, 3].map((level) => rebuildPrice(id, level))).toEqual([0, 2500, 5000])
  })

  it('takes payment now and goes up a level only when the builders finish', () => {
    const deal = ownDistillery()
    const paid = expectOk(
      upgradeWorkshop({ ...deal, portId: 'gdansk', workshopId: 'distillery', day: 10 }),
    )
    expect(paid.player.gold).toBe(deal.player.gold - rebuildPrice('distillery', 2))
    expect(rebuildDoneDay(paid.estate, 'distillery')).toBe(10 + WORKSHOP_LEVELS[1].buildDays)
    expect(finishRebuilding(paid.estate, 16).finished).toEqual([])
    const done = finishRebuilding(paid.estate, 17)
    expect(done.finished).toEqual(['distillery'])
    expect(workshopLevelOf(done.estate, 'distillery')).toBe(2)
    expect(rebuildDoneDay(done.estate, 'distillery')).toBeUndefined()
  })

  it('refuses a second rebuilding at once, beyond the top, elsewhere or unowned', () => {
    const deal = ownDistillery()
    const paid = expectOk(
      upgradeWorkshop({ ...deal, portId: 'gdansk', workshopId: 'distillery', day: 1 }),
    )
    const again = { ...paid, portId: 'gdansk' as const, workshopId: 'distillery' as const, day: 2 }
    expect(upgradeWorkshop(again)).toEqual({ ok: false, error: 'already-rebuilding' })
    const top = rebuild(rebuild(deal, 1), 30)
    expect(workshopLevelOf(top.estate, 'distillery')).toBe(3)
    expect(
      upgradeWorkshop({ ...top, portId: 'gdansk', workshopId: 'distillery', day: 60 }),
    ).toEqual({ ok: false, error: 'max-level' })
    expect(
      upgradeWorkshop({ ...deal, portId: 'lisbon', workshopId: 'distillery', day: 1 }),
    ).toEqual({ ok: false, error: 'wrong-port' })
    expect(
      upgradeWorkshop({ ...deal, portId: 'madeira', workshopId: 'sugarMill', day: 1 }),
    ).toEqual({ ok: false, error: 'not-owned' })
  })

  it('refuses a captain who cannot pay', () => {
    const deal = ownDistillery(2100)
    expect(
      upgradeWorkshop({ ...deal, portId: 'gdansk', workshopId: 'distillery', day: 1 }),
    ).toEqual({ ok: false, error: 'not-enough-gold' })
  })

  it('a rebuilt workshop makes more from the same warehouse, in whole units of input', () => {
    const top = rebuild(rebuild(ownDistillery(), 1), 30)
    const { estate, made } = produceDay(withGrain(top.estate, 100))
    expect(made.distillery).toBe(20)
    expect(estate.warehouses.gdansk?.grain.quantity).toBe(100 - 36)
    expect(ownedWorkshop(top.estate, 'distillery').outputPerDay).toBe(20)
    const odd = produceDay(withGrain(top.estate, 19))
    expect(odd.made.distillery).toBe(10)
    expect(odd.estate.warehouses.gdansk?.grain.quantity).toBe(1)
  })
})
