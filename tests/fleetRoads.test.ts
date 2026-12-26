import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { simpleRoute, type Convoy } from '../src/engine/convoys.ts'
import { createGame } from '../src/state/game.ts'
import { FleetRoads } from '../src/ui/fleet/FleetRoads.tsx'
import { placeOf, reportOf, troubleOf } from '../src/ui/fleet/fleetText.ts'
import { ShipSide } from '../src/ui/fleet/ShipSide.tsx'
import type { ConvoyActions } from '../src/ui/fleet/fleetActions.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'

const noop = () => {}
const actions: ConvoyActions = { hire: noop, setRoute: noop, supply: noop, arm: noop, order: noop, settle: noop }

const ship: Convoy = {
  id: 'c1',
  name: 'Чайка',
  ship: { type: 'caravel', hull: 60, cannons: 2 },
  captain: { name: 'Нуну Велью', xp: 0, skills: [], bent: 'sailor' },
  sailors: 12,
  cargo: { wine: { quantity: 40, averageCost: 14 } },
  at: PORT_POSITIONS.lisbon,
  port: 'lisbon',
  restDays: 0,
  next: 0,
  unpaid: 0,
  log: [],
  earned: 0,
  since: 1,
}
const { captain: _captain, ...empty } = ship
const game = createGame(3, { startPort: 'lisbon' })

describe('what a ship of the fleet tells', () => {
  it('flies a flag for each trouble, the worst first', () => {
    expect(troubleOf(empty)).toBe('без капітана')
    expect(troubleOf({ ...ship, unpaid: 2 })).toBe('не платять')
    expect(troubleOf({ ...ship, ship: { ...ship.ship, hull: 1 } })).toMatch(/^корпус/)
    expect(troubleOf(ship)).toBe('без наказу')
    expect(troubleOf({ ...ship, route: simpleRoute('lisbon', 'antwerp') })).toBeUndefined()
  })

  it('names her port, and reports an order before the route', () => {
    const routed = { ...ship, route: simpleRoute('lisbon', 'antwerp') }
    expect(placeOf(routed)).toBe('Лісабон')
    expect(reportOf(routed)).toContain('Вантажимося')
    expect(reportOf({ ...routed, order: { kind: 'sell', port: 'london' } })).toContain('до Лондона, там продам')
  })
})

describe('the roads', () => {
  const roads = (convoys: readonly Convoy[]) =>
    renderToStaticMarkup(createElement(FleetRoads, { game: { ...game, convoys }, actions }))

  it('shows the fleet, the own ship and a free berth', () => {
    const html = roads([ship])
    expect(html).toContain('«Чайка»')
    expect(html).toContain(`«${game.captain.shipName}»`)
    expect(html).toContain('Вільне місце')
  })

  it('tells how to get a second ship while there is none', () => {
    expect(roads([])).toContain('Купи на верфі ще один корабель')
  })
})

describe('alongside', () => {
  const side = (convoy: Convoy) =>
    renderToStaticMarkup(createElement(ShipSide, { game: { ...game, convoys: [convoy] }, convoy, actions, onBack: noop }))

  it('beside the player she can be armed and sold, elsewhere her captain gets a letter', () => {
    const here = side(ship)
    expect(here).toContain('Гармат 2 з 6')
    expect(here).toContain('Поставити гармату')
    expect(here).toContain('Розпустити команду')
    expect(here).toContain('Вино, 40 од.')
    const away = side({ ...ship, port: 'antwerp', at: PORT_POSITIONS.antwerp })
    expect(away).not.toContain('Поставити гармату')
    expect(away).toContain('Капітане, пливи в')
  })

  it('without a captain there is nobody to write to', () => {
    const html = side({ ...empty, port: 'antwerp', at: PORT_POSITIONS.antwerp })
    expect(html).toContain('На містку нікого')
    expect(html).not.toContain('Капітане, пливи в')
    expect(html).not.toContain('Дати маршрут')
  })
})
