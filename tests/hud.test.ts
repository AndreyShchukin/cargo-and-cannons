import { describe, expect, it } from 'vitest'
import { createGame, type GameState } from '../src/state/game.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  captainOf,
  hintText,
  hudLayoutFor,
  purseOf,
  shipVitals,
  WEAK_HULL,
} from '../src/ui/map/hudModel.ts'

const vital = (game: GameState, id: string) => {
  const found = shipVitals(game).find((one) => one.id === id)
  if (!found) throw new Error(`no ${id}`)
  return found
}

describe('hud layout', () => {
  it('gives a desktop and a landscape tablet three plates', () => {
    expect(hudLayoutFor(1440, 900)).toBe('wide')
    expect(hudLayoutFor(1024, 768)).toBe('wide')
  })
  it('splits a portrait tablet into two plates', () => {
    expect(hudLayoutFor(768, 1024)).toBe('split')
  })
  it('stacks rows on an upright phone', () => {
    expect(hudLayoutFor(390, 844)).toBe('stacked')
    expect(hudLayoutFor(360, 640)).toBe('stacked')
  })
  it('keeps a phone on its side to one low row', () => {
    expect(hudLayoutFor(844, 390)).toBe('strip')
    expect(hudLayoutFor(568, 320)).toBe('strip')
  })
})

describe('ship vitals', () => {
  it('lists the six figures in a fixed order', () => {
    expect(shipVitals(createGame(1)).map(({ id }) => id)).toEqual([
      'hold',
      'hull',
      'guns',
      'food',
      'medicine',
      'crew',
    ])
  })

  it('keeps every bar between empty and full', () => {
    for (const { share } of shipVitals(createGame(7))) {
      if (share === undefined) continue
      expect(share).toBeGreaterThanOrEqual(0)
      expect(share).toBeLessThanOrEqual(1)
    }
  })

  it('names a damaged hull in words, not only in colour', () => {
    const game = createGame(1)
    const hull = SHIP_TYPES[game.ship.type].hull
    const weak = { ...game, ship: { ...game.ship, hull: Math.floor(hull * WEAK_HULL) - 1 } }
    expect(vital(weak, 'hull').alert).toBe('пошкоджено')
    expect(vital(game, 'hull').alert).toBeUndefined()
  })

  it('warns when the food runs out', () => {
    const game = createGame(1)
    const hungry = { ...game, stores: { ...game.stores, provisions: 0 } }
    expect(vital(hungry, 'food').alert).toBe('закінчується')
  })

  it('warns of a short-handed crew', () => {
    const game = createGame(1)
    const few = { ...game, crew: { ...game.crew, sailors: 0 } }
    expect(vital(few, 'crew').alert).toBe('замало рук')
  })

  it('reads every hint as one sentence for screen readers', () => {
    const text = hintText(vital(createGame(1), 'hold').hint)
    expect(text).toMatch(/^Трюм\. Зайнято: /)
    expect(text).toMatch(/Натисни, щоб побачити вантаж$/)
  })
})

describe('purse', () => {
  it('shows the purse and the errands taken', () => {
    const game = { ...createGame(1), player: { ...createGame(1).player, gold: 24657 } }
    const purse = purseOf(game)
    expect(purse.gold.value.replace(/\s/g, ' ')).toBe('24 657')
    expect(purse.errands.value).toMatch(/^0\//)
    expect(purse.errands.tone).toBe('muted')
  })

  it('sums the day in the net hint', () => {
    const { net } = purseOf(createGame(1))
    expect(net.hint.rows.at(-1)?.label).toBe('Разом')
  })

  it('hides the hunt when there is none', () => {
    expect(purseOf(createGame(1)).wanted).toBeUndefined()
  })

  it('keeps the fleet on the plate before there is a second ship, so it can be found', () => {
    const fleet = purseOf(createGame(1)).fleet
    expect(fleet.value).toBe('0')
    expect(fleet.tone).toBe('muted')
  })
})

describe('captain', () => {
  it('starts at level one with an empty experience bar', () => {
    const captain = captainOf(createGame(1))
    expect(captain.level).toBe(1)
    expect(captain.xpShare).toBe(0)
    expect(captain.hasFreePoints).toBe(false)
  })
})
