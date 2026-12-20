import { describe, expect, it } from 'vitest'
import { PERISHABLES } from '../src/data/perishables.ts'
import { addSpoiled, spoilCargo, spoilsToday } from '../src/engine/spoilage.ts'
import { emptyCargo } from '../src/engine/trade.ts'
import { createGame, sailDay, setCourse, toPort, type GameState } from '../src/state/game.ts'

const grainFresh = PERISHABLES.grain?.freshDays ?? 0

describe('spoilage', () => {
  it('leaves cargo alone while it is fresh, then takes a share a day, at least one unit', () => {
    expect(spoilsToday('grain', 200, grainFresh - 1)).toBe(0)
    expect(spoilsToday('grain', 200, grainFresh)).toBe(2)
    expect(spoilsToday('grain', 10, grainFresh)).toBe(1)
    expect(spoilsToday('grain', 0, grainFresh)).toBe(0)
  })

  it('never touches goods that keep', () => {
    expect(spoilsToday('cloth', 500, 300)).toBe(0)
    expect(spoilsToday('silver', 500, 300)).toBe(0)
  })

  it('takes units from the hold but keeps what each unit cost', () => {
    const cargo = {
      ...emptyCargo(),
      grain: { quantity: 100, averageCost: 12 },
      cloth: { quantity: 50, averageCost: 40 },
    }
    const { cargo: after, spoiled } = spoilCargo(cargo, grainFresh + 5)
    expect(spoiled).toEqual({ grain: 1 })
    expect(after.grain).toEqual({ quantity: 99, averageCost: 12 })
    expect(after.cloth).toBe(cargo.cloth)
  })

  it('adds up over a passage', () => {
    expect(addSpoiled({ grain: 2 }, { grain: 3, fish: 1 })).toEqual({ grain: 5, fish: 1 })
  })
})

describe('spoilage at sea', () => {
  const underWay = (daysAtSea: number): GameState => {
    const game = { ...createGame(7), quietUntil: 1e9 }
    const set = setCourse(
      {
        ...game,
        player: {
          ...game.player,
          cargo: { ...game.player.cargo, grain: { quantity: 100, averageCost: 10 } },
        },
      },
      toPort('antwerp'),
    )
    if (!set.ok) throw new Error(set.error)
    return { ...set.state, daysAtSea }
  }

  it('a ship long out of port loses some grain each day under way', () => {
    const day = sailDay(underWay(grainFresh + 10))
    expect(day.spoiled).toEqual({ grain: 1 })
    expect(day.state.player.cargo.grain.quantity).toBe(99)
  })

  it('a fresh passage keeps the hold whole', () => {
    const day = sailDay(underWay(0))
    expect(day.spoiled).toBeUndefined()
    expect(day.state.player.cargo.grain.quantity).toBe(100)
  })
})
