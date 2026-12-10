import { describe, expect, it } from 'vitest'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  barrelCapacity,
  barrelPrice,
  BARREL_PRICE,
  CHEAP_BARREL_PRICE,
  RATIONS_PER_BARREL,
  STARTING_FOOD_DAYS,
} from '../src/data/supplies.ts'
import {
  barrelsToFill,
  buyProvisions,
  eatDay,
  fitStores,
  foodDays,
  mouthsOf,
  rationCapacity,
} from '../src/engine/supplies.ts'
import { createPlayer } from '../src/engine/trade.ts'
import {
  buyProvisionsHere,
  createGame,
  fillStoresHere,
  sailDay,
  setCourse,
  toPort,
  type GameState,
} from '../src/state/game.ts'
import { loadGame, SAVE_KEY, type SaveStorage } from '../src/state/save.ts'

const quiet = (game: GameState): GameState => ({ ...game, quietUntil: 1e9 })

const memoryStorage = (): SaveStorage => {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

describe('the store room', () => {
  it('holds forty days for the largest crew and never takes hold space', () => {
    expect(barrelCapacity('hoy')).toBe(SHIP_TYPES.hoy.crew.max * 4)
    const game = createGame(1)
    expect(game.player.holdCapacity).toBe(SHIP_TYPES.hoy.hold)
  })

  it('starts a new game with a month of food', () => {
    const game = createGame(1)
    expect(foodDays(game.stores, game.crew)).toBe(STARTING_FOOD_DAYS)
  })

  it('counts officers as mouths to feed', () => {
    expect(mouthsOf({ sailors: 8, navigator: { role: 'navigator', name: 'X' } })).toBe(9)
  })

  it('sells food cheaper in grain and fish ports', () => {
    expect(barrelPrice('gdansk')).toBe(CHEAP_BARREL_PRICE)
    expect(barrelPrice('lisbon')).toBe(BARREL_PRICE)
  })
})

describe('buying provisions', () => {
  const player = { ...createPlayer(), gold: 1000 }
  const empty = { provisions: 0 }

  it('takes the price and fills the barrels', () => {
    const result = buyProvisions(player, empty, 'hoy', 'lisbon', 10)
    expect(result.ok && result.stores.provisions).toBe(10 * RATIONS_PER_BARREL)
    expect(result.ok && result.player.gold).toBe(1000 - 10 * BARREL_PRICE)
  })

  it('refuses more than the store room holds, or the purse pays', () => {
    expect(buyProvisions(player, empty, 'hoy', 'lisbon', barrelCapacity('hoy') + 1)).toEqual({
      ok: false,
      error: 'store-full',
    })
    expect(buyProvisions({ ...player, gold: 5 }, empty, 'hoy', 'lisbon', 2)).toEqual({
      ok: false,
      error: 'not-enough-gold',
    })
  })

  it('fills the store room in port, and only in port', () => {
    const game = { ...createGame(1), stores: empty }
    const filled = fillStoresHere(game)
    expect(filled.ok && filled.state.stores.provisions).toBe(rationCapacity('hoy'))
    expect(filled.ok && barrelsToFill(filled.state.stores, 'hoy')).toBe(0)
    const atSea = setCourse(game, toPort('madeira'))
    expect(atSea.ok && buyProvisionsHere(atSea.state, 1)).toEqual({ ok: false, error: 'at-sea' })
  })

  it('sells back what a smaller ship cannot hold', () => {
    const full = { provisions: rationCapacity('galleon') }
    const fitted = fitStores(full, 'hoy', 'lisbon')
    expect(fitted.stores.provisions).toBe(rationCapacity('hoy'))
    expect(fitted.refund).toBeGreaterThan(0)
  })
})

describe('eating at sea', () => {
  it('eats a ration a hand a day', () => {
    const meal = eatDay({ provisions: 100 }, { sailors: 8 })
    expect(meal).toEqual({ stores: { provisions: 92 }, crew: { sailors: 8 }, starved: 0 })
  })

  it('loses a tenth of the sailors, at least one, when the food runs out', () => {
    expect(eatDay({ provisions: 0 }, { sailors: 8 }).starved).toBe(1)
    expect(eatDay({ provisions: 3 }, { sailors: 30 }).crew.sailors).toBe(27)
  })

  it('uses up food day by day on a voyage and not in port', () => {
    const game = quiet(createGame(3))
    const sailing = setCourse(game, toPort('madeira'))
    if (!sailing.ok) throw new Error('no course')
    const day = sailDay(sailing.state)
    expect(day.state.stores.provisions).toBe(game.stores.provisions - mouthsOf(game.crew))
  })

  it('starves the crew on an empty larder', () => {
    const game = quiet({ ...createGame(3), stores: { provisions: 0 } })
    const sailing = setCourse(game, toPort('madeira'))
    if (!sailing.ok) throw new Error('no course')
    const day = sailDay(sailing.state)
    expect(day.starved).toBe(1)
    expect(day.state.crew.sailors).toBe(game.crew.sailors - 1)
  })
})

describe('saves from before the store room', () => {
  it('gives the old crew a month of food', () => {
    const { stores: _none, ...game } = createGame(5)
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, version: 18 }))
    const loaded = loadGame(storage)
    expect(loaded?.version).toBe(19)
    expect(loaded && foodDays(loaded.stores, loaded.crew)).toBe(STARTING_FOOD_DAYS)
  })
})
