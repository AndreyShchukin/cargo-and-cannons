import { describe, expect, it } from 'vitest'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { SAILOR_WAGE } from '../src/data/crew.ts'
import {
  barrelCapacity,
  barrelPrice,
  BARREL_PRICE,
  CHARGE_PRICE,
  chargeCapacity,
  CHARGES_PER_CANNON,
  OLD_SAVE_CHARGES_PER_CANNON,
  PRIZE_CHARGES_PER_CANNON,
  CHEAP_BARREL_PRICE,
  MEDICINE_PRICE,
  medicineCapacity,
  RATIONS_PER_BARREL,
  SICK_DAYS_TREATED,
  SICK_DAYS_UNTREATED,
  STARTING_FOOD_DAYS,
  STARTING_MEDICINE,
} from '../src/data/supplies.ts'
import { dailyWages, layUp, recoverDay } from '../src/engine/crew.ts'
import { applySeaEvent } from '../src/engine/events.ts'
import { battleSpoils, fightRound, startBattle } from '../src/engine/battle.ts'
import { createRng } from '../src/engine/rng.ts'
import { SHIP_ARMS } from '../src/data/battle.ts'
import {
  barrelsToFill,
  buyProvisions,
  chargesOf,
  eatDay,
  fitStores,
  foodDays,
  medicineOf,
  mouthsOf,
  rationCapacity,
  treatSick,
} from '../src/engine/supplies.ts'
import { createPlayer } from '../src/engine/trade.ts'
import {
  buyChargesHere,
  buyMedicineHere,
  fightEncounter,
  fightRoundHere,
  buyProvisionsHere,
  createGame,
  GAME_STATE_VERSION,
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
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    expect(loaded && foodDays(loaded.stores, loaded.crew)).toBe(STARTING_FOOD_DAYS)
  })
})

describe('medicine and the sick', () => {
  it('treats five sick to a chest: few die and they are up in three days', () => {
    expect(treatSick(5, { provisions: 0, medicine: 1 })).toEqual({
      treated: 5,
      chestsUsed: 1,
      died: 1,
      days: SICK_DAYS_TREATED,
    })
  })

  it('lets half the untreated die and the rest lie a week', () => {
    expect(treatSick(6, { provisions: 0 })).toEqual({
      treated: 0,
      chestsUsed: 0,
      died: 3,
      days: SICK_DAYS_UNTREATED,
    })
  })

  it('sets the sick apart from the working sailors, then gets them up', () => {
    const crew = layUp({ sailors: 10 }, 3, 2)
    expect(crew).toEqual({ sailors: 7, sick: { count: 3, days: 2 } })
    expect(mouthsOf(crew)).toBe(10)
    expect(dailyWages(crew)).toBe(10 * SAILOR_WAGE)
    expect(recoverDay(crew)).toEqual({ sailors: 7, sick: { count: 3, days: 1 } })
    expect(recoverDay(recoverDay(crew))).toEqual({ sailors: 10 })
  })

  it('opens the chests and lays up the sick when the sickness strikes', () => {
    const event = {
      kind: 'sickness' as const,
      sick: 4,
      ...treatSick(4, { provisions: 0, medicine: 1 }),
    }
    const game = createGame(1)
    const after = applySeaEvent(game, event)
    expect(after.crew.sailors).toBe(game.crew.sailors - 4)
    expect(after.crew.sick).toEqual({ count: 4, days: SICK_DAYS_TREATED })
  })

  it('nurses the sick back to health on reaching port', () => {
    const start = quiet(createGame(3))
    const sailing = setCourse(start, toPort('seville'))
    if (!sailing.ok) throw new Error('no course')
    let state: GameState = { ...sailing.state, crew: layUp(sailing.state.crew, 2, 30) }
    for (let day = 0; day < 20 && state.voyage; day++) state = sailDay(state).state
    expect(state.location).toEqual(toPort('seville'))
    expect(state.crew.sick).toBeUndefined()
  })

  it('fills food and medicine with one tap', () => {
    const game = { ...createGame(1), stores: { provisions: 0 } }
    const filled = fillStoresHere(game)
    expect(filled.ok && medicineOf(filled.state.stores)).toBe(medicineCapacity('hoy'))
    expect(filled.ok && filled.total).toBe(
      barrelCapacity('hoy') * BARREL_PRICE + medicineCapacity('hoy') * MEDICINE_PRICE,
    )
  })

  it('starts a new captain with a chest', () => {
    expect(medicineOf(createGame(1).stores)).toBe(STARTING_MEDICINE)
    expect(buyMedicineHere(createGame(1), 1).ok).toBe(true)
  })
})

describe('charges of powder and shot', () => {
  const armed = (charges?: number): GameState => {
    const base = createGame(2)
    return {
      ...base,
      ship: { ...base.ship, cannons: 2 },
      stores: { ...base.stores, ...(charges !== undefined && { charges }) },
      encounter: { foe: 'sale-rover' },
    }
  }

  it('holds twenty a gun port and costs two ducats each', () => {
    expect(chargeCapacity('hoy')).toBe(SHIP_TYPES.hoy.gunPorts * 20)
    const bought = buyChargesHere(armed(0), 10)
    expect(bought.ok && chargesOf(bought.state.stores, 2)).toBe(10)
    expect(bought.ok && bought.total).toBe(10 * CHARGE_PRICE)
    expect(buyChargesHere(armed(0), chargeCapacity('hoy') + 1)).toEqual({
      ok: false,
      error: 'store-full',
    })
  })

  it('gives an old save ten for every cannon', () => {
    expect(chargesOf({ provisions: 0 }, 4)).toBe(4 * OLD_SAVE_CHARGES_PER_CANNON)
  })

  it('spends a charge a cannon each volley', () => {
    const started = fightEncounter(armed(5))
    if (!started.ok) throw new Error(started.error)
    const round = fightRoundHere(started.state, 'round')
    expect(round.ok && chargesOf(round.state.stores, 2)).toBe(3)
  })

  it('leaves the guns silent without charges', () => {
    const base = createGame(2)
    const battle = startBattleFor('sale-rover')
    const silent = fightRound(
      {
        battle,
        ship: { ...base.ship, cannons: 2 },
        crew: base.crew,
        order: 'round',
        speed: 85,
        charges: 0,
      },
      createRng(1),
    )
    expect(silent.chargesUsed).toBe(0)
    expect(silent.battle.log[0]?.hullDealt).toBe(0)
  })

  it('fires only as many guns as there are charges', () => {
    const base = createGame(2)
    const battle = startBattleFor('sale-rover')
    const one = fightRound(
      {
        battle,
        ship: { ...base.ship, cannons: 2 },
        crew: base.crew,
        order: 'round',
        speed: 85,
        charges: 1,
      },
      createRng(1),
    )
    expect(one.chargesUsed).toBe(1)
  })

  it('fills twenty a cannon with the rest of the stores', () => {
    const { encounter: _none, ...docked } = armed(0)
    const filled = fillStoresHere(docked)
    expect(filled.ok && chargesOf(filled.state.stores, 2)).toBe(2 * CHARGES_PER_CANNON)
  })

  it('takes charges from a captured ship', () => {
    const battle = { ...startBattleFor('sale-rover'), end: 'captured' as const }
    const { cannons } = SHIP_ARMS['sale-rover']
    const { charges } = battleSpoils(battle, createRng(3))
    expect(charges).toBeGreaterThanOrEqual(cannons * PRIZE_CHARGES_PER_CANNON.min)
    expect(charges).toBeLessThanOrEqual(cannons * PRIZE_CHARGES_PER_CANNON.max)
  })
})

const startBattleFor = (foe: 'sale-rover') => startBattle(foe, createRng(9))
