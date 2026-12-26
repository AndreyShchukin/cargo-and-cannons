import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { PortId } from '../src/data/ports.ts'
import { emptyCargo } from '../src/engine/trade.ts'
import type { Estate } from '../src/engine/production.ts'
import { createGame, type GameState } from '../src/state/game.ts'
import {
  firstPort,
  flagOf,
  lotsIn,
  markOf,
  portWords,
  workshopDay,
} from '../src/ui/holdings/holdingsView.ts'
import { PortsView } from '../src/ui/holdings/PortsView.tsx'
import type { YardSpotId } from '../src/ui/yard/yardLayout.ts'

const noop = () => {}

const withGrain = (quantity: number) => ({
  ...emptyCargo(),
  grain: { quantity, averageCost: 12 },
})

const withEstate = (estate: Partial<Estate>, portId: PortId = 'lisbon'): GameState => {
  const game = createGame(1)
  return {
    ...game,
    location: { kind: 'port', portId },
    estate: { ...game.estate, ...estate },
  }
}

const BAKERY = withEstate({ workshops: ['bakery'], warehouses: { lisbon: withGrain(60) } })
const IDLE = withEstate({ workshops: ['bakery'], warehouses: { lisbon: emptyCargo() } })

const show = (game: GameState, initialSpot?: YardSpotId): string =>
  renderToStaticMarkup(createElement(PortsView, { game, onGoTo: noop, initialSpot }))

describe('a port seen from afar', () => {
  it('says that a workshop stands idle, and for want of what', () => {
    expect(flagOf(IDLE, 'lisbon')).toEqual({ tone: 'bad', text: 'простій' })
    expect(markOf(IDLE, 'lisbon', 'bakery')).toBe('trouble')
    expect(workshopDay(IDLE, 'bakery').missing).toEqual(['grain'])
  })

  it('has no mark while all is well', () => {
    expect(flagOf(BAKERY, 'lisbon').tone).toBe('calm')
    expect(markOf(BAKERY, 'lisbon', 'bakery')).toBeUndefined()
    expect(portWords(BAKERY, 'lisbon')).toContain('Майстерень 1, працює 1.')
  })

  it('says that the storehouse is full, and that rent waits', () => {
    const full = withEstate({ warehouses: { genoa: withGrain(200) } })
    expect(flagOf(full, 'genoa').text).toBe('склад повний')
    expect(markOf(full, 'genoa', 'warehouse')).toBe('trouble')
    const rented = withEstate({ holdings: { venice: { houses: 2, hasManor: false, till: 90 } } })
    expect(flagOf(rented, 'venice')).toEqual({ tone: 'gold', text: 'у касі 90' })
    expect(markOf(rented, 'venice', 'houses')).toBe('money')
  })

  it('marks nothing that is not the player’s', () => {
    expect(markOf(withEstate({}), 'lisbon', 'bakery')).toBeUndefined()
  })
})

describe('the port shown first', () => {
  const both = { ...IDLE.estate, warehouses: { lisbon: emptyCargo(), genoa: withGrain(5) } }

  it('is the one the ship lies in', () => {
    expect(firstPort(withEstate(both, 'genoa'))).toBe('genoa')
  })

  it('is else the one in trouble', () => {
    expect(firstPort(withEstate(both, 'london'))).toBe('lisbon')
  })

  it('is none with nothing owned', () => {
    expect(firstPort(withEstate({}))).toBeUndefined()
  })
})

describe('the storehouse', () => {
  it('lists the biggest lots first and leaves out empty ones', () => {
    const cargo = { ...withGrain(5), wine: { quantity: 9, averageCost: 15 } }
    expect(lotsIn(cargo).map(({ goodId }) => goodId)).toEqual(['wine', 'grain'])
  })
})

describe('what the window tells', () => {
  it('keeps the old words with nothing owned', () => {
    expect(show(withEstate({}))).toContain('Поки нічого.')
  })

  it('tells of a workshop, the storehouse, the houses, the land and the steward', () => {
    const game = withEstate({
      ...BAKERY.estate,
      holdings: { lisbon: { houses: 3, hasManor: true, till: 140 } },
      stewards: { lisbon: { name: 'Антоніу Пінту', skill: 2, orders: {}, toBank: true } },
    })
    expect(show(game, 'bakery')).toContain('сировини на')
    expect(show(game, 'warehouse')).toContain('Зайнято 60 з 200')
    expect(show(game, 'houses')).toContain('Твоїх 3.')
    expect(show(game, 'land')).toContain('Щодня дає')
    expect(show(game, 'steward')).toContain('Антоніу Пінту')
  })

  it('says what is not the player’s yet', () => {
    expect(show(BAKERY, 'houses')).toContain('Ще не твоє.')
  })

  it('leads into the port the ship lies in, and sets a course to any other', () => {
    expect(show(BAKERY)).toContain('Зайти в порт')
    expect(show({ ...BAKERY, location: { kind: 'port', portId: 'genoa' } })).toContain(
      'Прокласти курс',
    )
  })
})
