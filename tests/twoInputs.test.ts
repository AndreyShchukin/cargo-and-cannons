import { describe, expect, it } from 'vitest'
import { PORT_IDS, tradedGoods } from '../src/data/ports.ts'
import { workshopGoods, workshopsIn, type Workshop } from '../src/data/workshops.ts'
import {
  dailyOutput,
  daysOfInputLeft,
  missingInputs,
  runWorkshop,
  type OpenedInputs,
} from '../src/engine/production.ts'
import { addToLot, emptyCargo, type Cargo } from '../src/engine/trade.ts'

/** A dye works that no port sells yet: cloth with a pinch of indigo. */
const DYE_WORKS: Workshop = {
  id: 'distillery',
  name: 'Фарбарня',
  portId: 'london',
  inputs: [
    { goodId: 'cloth', perOutput: 1 },
    { goodId: 'indigo', perOutput: 0.05 },
  ],
  output: 'brandy',
  outputPerDay: 8,
  price: 13_000,
  rebuildPrice: 13_000,
}

const stocked = (cloth: number, indigo: number): Cargo => {
  const empty = emptyCargo()
  return {
    ...empty,
    cloth: addToLot(empty.cloth, cloth, cloth * 20),
    indigo: addToLot(empty.indigo, indigo, indigo * 100),
  }
}

const work = (days: number, start: Cargo) => {
  let state: { warehouse: Cargo; opened: OpenedInputs } = { warehouse: start, opened: {} }
  for (let day = 0; day < days; day++)
    state = runWorkshop(DYE_WORKS, state.warehouse, state.opened)
  return state
}

describe('a workshop with two inputs', () => {
  it('uses up a pinch of dye as slowly as the recipe says', () => {
    const { warehouse } = work(100, stocked(800, 40))
    expect(warehouse.brandy.quantity).toBe(800)
    expect(warehouse.cloth.quantity).toBe(0)
    expect(warehouse.indigo.quantity).toBe(0)
  })

  it('takes a whole unit out and lives on it for days', () => {
    const { warehouse, opened } = work(1, stocked(100, 3))
    expect(warehouse.indigo.quantity).toBe(2)
    expect(opened.indigo).toBeCloseTo(0.6)
    expect(work(2, stocked(100, 3)).warehouse.indigo.quantity).toBe(2)
  })

  it('makes only what the scarcer input allows', () => {
    expect(dailyOutput(DYE_WORKS, stocked(5, 10))).toBe(5)
    expect(dailyOutput(DYE_WORKS, stocked(100, 0))).toBe(0)
    expect(dailyOutput(DYE_WORKS, stocked(100, 0), { indigo: 0.1 })).toBe(2)
    expect(daysOfInputLeft(DYE_WORKS, stocked(800, 1))).toBe(3)
  })

  it('names what it is waiting for', () => {
    expect(missingInputs(DYE_WORKS, stocked(100, 0))).toEqual(['indigo'])
    expect(missingInputs(DYE_WORKS, stocked(0, 0))).toEqual(['cloth', 'indigo'])
    expect(missingInputs(DYE_WORKS, stocked(8, 1))).toEqual([])
  })

  it('carries the cost of both inputs over to the output', () => {
    const { warehouse } = work(100, stocked(800, 40))
    expect(warehouse.brandy.averageCost).toBeCloseTo((800 * 20 + 40 * 100) / 800)
  })
})

describe('the market of a workshop town', () => {
  it('always deals in what its workshops take in and give out', () => {
    for (const portId of PORT_IDS)
      for (const workshop of workshopsIn(portId))
        expect(tradedGoods(portId)).toEqual(expect.arrayContaining(workshopGoods(workshop)))
  })
})
