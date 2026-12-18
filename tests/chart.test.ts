import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PORTS } from '../src/data/ports.ts'
import { GOODS } from '../src/data/goods.ts'
import { createGame, hearRumour, planVoyage, toPort, type Location } from '../src/state/game.ts'
import { formatAmount, formatDays } from '../src/ui/format.ts'
import { PLAGUE_TEXT } from '../src/ui/useGame.ts'
import { openingView } from '../src/ui/map/mapView.ts'
import { tierOf } from '../src/ui/map/mapTier.ts'
import { ShipMarker } from '../src/ui/map/ShipMarker.tsx'
import { VoyagePanel } from '../src/ui/map/VoyagePanel.tsx'

const game = createGame(7, { startPort: 'lisbon' })
const noop = () => {}
const route = (target?: Location, state = game) =>
  renderToStaticMarkup(createElement(VoyagePanel, {
    game: state,
    target,
    plan: target && planVoyage(state, target),
    onSail: noop,
    onClear: noop,
  }))

describe('illustrated route sheet', () => {
  it('prompts for a destination before offering a sailing action', () => {
    const html = route()
    expect(html).toContain('Прокласти курс')
    expect(html).not.toContain('<button')
  })

  it('uses the destination panorama and the actual sailing plan', () => {
    const target = toPort('madeira')
    const plan = planVoyage(game, target)!
    const html = route(target)
    expect(html).toContain('/madeira.webp')
    expect(html).toContain(PORTS.madeira.name)
    expect(html).toContain(formatDays(plan.days))
    expect(html).toContain(formatAmount(plan.path.distance))
    expect(html).toContain('Відплисти')
    expect(html).toContain('aria-label="Скасувати вибір"')
    expect(html).not.toContain('<table')
  })

  it('keeps trade notes collapsed and never substitutes another city’s panorama', () => {
    const html = route(toPort('salvador'))
    const details = html.match(/<details[^>]*>.*?<\/details>/s)?.[0]
    expect(details).toContain('Відомості про порт')
    expect(details).not.toContain(' open')
    for (const good of PORTS.salvador.produces) expect(details).toContain(GOODS[good].name)
    expect(html).not.toContain('/captainArt/ports/')
    expect(html).toContain('Контрабанда')
  })

  it('keeps remembered prices behind the price disclosure', () => {
    const heard = hearRumour(game, 'london')
    if (!heard.ok) throw new Error(heard.error)
    const html = route(toPort('london'), heard.state)
    expect(html).toMatch(/<details class="chart-intel"><summary>Відомі ціни<\/summary>.*<table/s)
    expect(html).not.toContain('ціни невідомі')
  })

  it('allows cancelling a closed port without offering to sail or trade', () => {
    const html = route(toPort('arkhangelsk'))
    expect(html).toContain(PLAGUE_TEXT)
    expect(html).toContain('Скасувати вибір')
    expect(html).not.toContain('Відплисти')
    expect(html).not.toContain('<details')
  })
})

it('keeps the player marker actionable and uses the painted hoy only for a hoy', () => {
  const marker = (type: 'hoy' | 'caravel') =>
    renderToStaticMarkup(
      createElement('svg', null, createElement(ShipMarker, {
        type,
        at: { x: 90, y: 70 },
        heading: 270,
        onClick: noop,
        docked: true,
      })),
    )
  expect(marker('hoy')).toContain('/hoy.webp')
  expect(marker('caravel')).not.toContain('/hoy.webp')
  for (const html of [marker('hoy'), marker('caravel')]) {
    expect(html).toContain('aria-label="Мій корабель"')
    expect(html).toContain('role="button"')
    expect(html).toMatch(/tabindex="0"/i)
  }
})

it.each([[320, 568], [568, 320], [844, 390]])(
  'opens with port names and the ship in view at %i × %i',
  (width, height) => {
    const ship = { x: 2400, y: 900 }
    const view = openingView(width / height, ship, width)
    expect(tierOf(width / view.width)).toBe('near')
    expect(view.x + view.width / 2).toBeCloseTo(ship.x)
    expect(view.y + view.height / 2).toBeCloseTo(ship.y)
  },
)
