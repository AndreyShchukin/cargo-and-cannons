import { describe, expect, it } from 'vitest'
import { PORTS, goodRole, pricingAt, tradedGoods, type PortId } from '../src/data/ports.ts'
import { WORKSHOPS, type WorkshopId } from '../src/data/workshops.ts'
import { buyWorkshop, createEstate, produceDay } from '../src/engine/production.ts'
import type { Reputation } from '../src/engine/reputation.ts'
import { battleSpoils, startBattle } from '../src/engine/battle.ts'
import { createRng } from '../src/engine/rng.ts'
import { addToLot, createPlayer, emptyCargo, totalUnits } from '../src/engine/trade.ts'
import { createGame, GAME_STATE_VERSION } from '../src/state/game.ts'
import { loadGame, SAVE_KEY } from '../src/state/save.ts'

const NEW_GOODS = [
  'potash',
  'beer',
  'stockfish',
  'biscuit',
  'sherry',
  'refinedSugar',
  'dyedCloth',
  'tapestry',
  'soda',
  'oliveOil',
  'soap',
  'glass',
  'carpets',
  'velvet',
  'chintz',
  'arrack',
  'lacquer',
] as const
const NEW_WORKSHOPS = ['potashWorks', 'brewery', 'fishRacks', 'bakery', 'bodega'] as const

const deal = (workshopId: WorkshopId) => ({
  estate: createEstate(),
  player: { ...createPlayer(), gold: 20_000 },
  portId: WORKSHOPS[workshopId].portId,
  workshopId,
})

describe('the northern and Atlantic workshops', () => {
  it.each(NEW_WORKSHOPS)('%s works for ten days on ten days of input', (id) => {
    const bought = buyWorkshop(deal(id))
    if (!bought.ok) throw new Error(bought.error)
    const { portId, inputs, output, outputPerDay } = WORKSHOPS[id]
    const [{ goodId, perOutput }] = inputs
    const need = outputPerDay * perOutput * 10
    const empty = emptyCargo()
    let estate = {
      ...bought.estate,
      warehouses: { [portId]: { ...empty, [goodId]: addToLot(empty[goodId], need, need) } },
    }
    for (let day = 0; day < 10; day++) estate = produceDay(estate).estate
    expect(estate.warehouses[portId]?.[output].quantity).toBe(outputPerDay * 10)
    expect(estate.warehouses[portId]?.[goodId].quantity).toBe(0)
  })

  it('are not sold by a hostile country', () => {
    expect(buyWorkshop({ ...deal('bodega'), reputation: { spain: -100 } })).toEqual({
      ok: false,
      error: 'not-trusted',
    })
  })

  it('show their goods only where they are made or needed', () => {
    const portsWith = (goodId: (typeof NEW_GOODS)[number]) =>
      (Object.keys(PORTS) as PortId[]).filter((id) => tradedGoods(id).includes(goodId)).sort()
    expect(portsWith('beer')).toEqual(['bergen', 'gdansk', 'lubeck'])
    expect(portsWith('stockfish')).toEqual(['bergen', 'lisbon', 'seville', 'venice'])
  })
})

describe('the great workshops', () => {
  const refinery = (reputation: Reputation, level: number) => {
    const result = buyWorkshop({ ...deal('sugarRefinery'), reputation, level })
    return result.ok ? 'sold' : result.error
  }

  it('are sold only to a friend of the country at level 10', () => {
    expect(refinery({ dutchRepublic: 25 }, 10)).toBe('sold')
    expect(refinery({ dutchRepublic: 24 }, 10)).toBe('not-friendly')
    expect(refinery({ dutchRepublic: 25 }, 9)).toBe('level-too-low')
    expect(refinery({ dutchRepublic: -100 }, 60)).toBe('not-trusted')
    expect(buyWorkshop(deal('dyeWorks'))).toEqual({ ok: false, error: 'level-too-low' })
  })

  it('dye 100 days’ cloth with 40 indigo', () => {
    const { inputs, outputPerDay } = WORKSHOPS.dyeWorks
    expect(inputs[1].perOutput * outputPerDay * 100).toBeCloseTo(40)
  })
})

describe('the eastern workshops', () => {
  it('stand where their raw goods are at hand', () => {
    for (const id of ['chintzWorks', 'arrackStill', 'lacquerWorks'] as const) {
      const { portId, inputs } = WORKSHOPS[id]
      for (const { goodId } of inputs) expect(goodRole(portId, goodId)).toBe('produces')
    }
  })

  it('pay no far-from-home price for sugar and wood', () => {
    expect(pricingAt('bantam', 'sugar').markup).toBe(1)
    expect(pricingAt('nagasaki', 'wood').markup).toBe(1)
  })
})

describe('the velvet works', () => {
  const friend = { ...deal('velvetWorks'), reputation: { genoa: 25 } }
  const player = { ...createPlayer(), gold: 30_000 }

  it('is sold from level 20', () => {
    expect(buyWorkshop({ ...friend, player, level: 19 })).toEqual({
      ok: false,
      error: 'level-too-low',
    })
    expect(buyWorkshop({ ...friend, player, level: 20 }).ok).toBe(true)
  })

  it('makes 2 and 3 units by turns: 5 from one unit of silk in two days', () => {
    const bought = buyWorkshop({ ...friend, player, level: 20 })
    if (!bought.ok) throw new Error(bought.error)
    const empty = emptyCargo()
    let estate = {
      ...bought.estate,
      warehouses: { genoa: { ...empty, silk: addToLot(empty.silk, 2, 200) } },
    }
    const made: (number | undefined)[] = []
    for (let day = 0; day < 5; day++) {
      const result = produceDay(estate)
      made.push(result.made.velvetWorks)
      estate = { ...estate, ...result.estate, warehouses: { ...estate.warehouses, ...result.estate.warehouses } }
    }
    expect(made).toEqual([2, 3, 2, 3, undefined])
    expect(estate.warehouses.genoa.velvet).toEqual({ quantity: 10, averageCost: 20 })
  })
})

describe('a full warehouse', () => {
  it('stops a workshop that makes more than it uses, until there is room', () => {
    const { estate } = { estate: { ...createEstate(), workshops: ['brewery' as const] } }
    const empty = emptyCargo()
    const holding = (grain: number, beer: number) => ({
      ...estate,
      warehouses: {
        lubeck: {
          ...empty,
          grain: addToLot(empty.grain, grain, grain),
          beer: addToLot(empty.beer, beer, beer),
        },
      },
    })
    // one beer takes the place of the grain opened for it; the next would need a new place
    const full = produceDay(holding(100, 100))
    expect(full.made).toEqual({ brewery: 1 })
    expect(totalUnits(full.estate.warehouses.lubeck ?? empty)).toBe(200)
    expect(produceDay(full.estate).made).toEqual({})
    // 6 places: 13 beer out of 7 grain (the last one half used) fill them
    const tight = produceDay(holding(100, 94))
    expect(tight.made).toEqual({ brewery: 13 })
    expect(totalUnits(tight.estate.warehouses.lubeck ?? empty)).toBe(200)
    expect(produceDay(holding(100, 0)).made).toEqual({ brewery: 20 })
  })
})

describe('a save from before the new goods', () => {
  it('gets them at a fresh world’s stocks and keeps everything else', () => {
    const game = createGame(3)
    const strip = <T extends object>(goods: T): T => {
      const copy = { ...goods } as Record<string, unknown>
      for (const id of NEW_GOODS) delete copy[id]
      return copy as T
    }
    const old = {
      ...game,
      version: 36,
      market: Object.fromEntries(
        Object.entries(game.market).map(([port, stocks]) => [port, strip({ ...stocks, grain: 77 })]),
      ),
      player: { ...game.player, gold: 4321, cargo: strip(game.player.cargo) },
      estate: { ...game.estate, warehouses: { gdansk: strip(emptyCargo()) } },
    }
    const items = new Map([[SAVE_KEY, JSON.stringify(old)]])
    const loaded = loadGame({
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, value),
      removeItem: (key) => void items.delete(key),
    })
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    expect(loaded?.player.gold).toBe(4321)
    expect(loaded?.market.gdansk.grain).toBe(77)
    expect(loaded?.market.gdansk.potash).toBe(createGame(1).market.gdansk.potash)
    expect(loaded?.estate.warehouses.gdansk?.beer).toEqual({ quantity: 0, averageCost: 0 })
  })
})

describe('velvet', () => {
  it('never fills a merchant’s hold by chance', () => {
    const rng = createRng(11)
    const battle = { ...startBattle('anna', rng), end: 'captured' as const }
    for (let i = 0; i < 300; i++) {
      const goods = battleSpoils(battle, rng, 1, 1).goods ?? []
      expect(goods.map((lot) => lot.goodId)).not.toContain('velvet')
    }
  })
})
