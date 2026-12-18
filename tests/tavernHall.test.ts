import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PORT_IDS, type PortId } from '../src/data/ports.ts'
import { RUMOUR_PRICE } from '../src/engine/rumours.ts'
import { createGame, sailorPriceFor } from '../src/state/game.ts'
import { TavernHall } from '../src/ui/TavernHall.tsx'
import { TALL_HALL, tavernArt } from '../src/ui/tavernArt.ts'
import { CORNER_IDS, cornerLabels, type CornerId } from '../src/ui/tavernLooks.ts'

const game = createGame(7, { startPort: 'lisbon' })
const hall = (portId: PortId, corner?: CornerId) =>
  renderToStaticMarkup(createElement(TavernHall, {
    portId, corner,
    sailorPrice: sailorPriceFor(game),
    onBack: () => {},
    onPick: () => {},
    receipt: 'receipt',
  }, 'action content'))

describe('illustrated tavern', () => {
  it('serves both orientations and the four labelled actions in every port', () => {
    for (const port of PORT_IDS) {
      const art = tavernArt(port)
      const html = hall(port)
      expect(html).toContain(`media="${TALL_HALL}"`)
      expect(html).toContain(`/${art.region}-wide.webp`)
      expect(html).toContain(`/${art.region}-tall.webp`)
      expect(html.match(/<button /g)).toHaveLength(4)
      for (const corner of CORNER_IDS) {
        expect(art.icons[corner]).toMatch(/\.webp$/)
        expect(html).toContain(`data-corner="${corner}"`)
        expect(html).toContain(`aria-label="${cornerLabels(port)[corner]}"`)
      }
    }
  })

  it('matches the house and counter in each region', () => {
    expect(tavernArt('lisbon').icons.bar).toContain('tankard.webp')
    expect(tavernArt('amsterdam').region).toBe('northern')
    expect(tavernArt('salvador').region).toBe('tropical')
    expect(tavernArt('alexandria').icons.bar).toContain('coffee.webp')
    expect(hall('mocha')).toContain('Кавовий очаг')
    expect(hall('hormuz')).toContain('Стійка')
  })

  it('quotes the game prices and keeps the action content out of the hall', () => {
    const html = hall('lisbon')
    const price = (label: string) => html.split(`data-corner="${label}"`)[1]?.split('</button>')[0]
    expect(price('bar')).toContain(`/>${RUMOUR_PRICE}<`)
    expect(price('tables')).toContain(`/>${sailorPriceFor(game)}<`)
    expect(html).not.toContain('action content')
  })

  it.each(CORNER_IDS)('shows %s with a way back and no hidden actions to tab into', (corner) => {
    const html = hall('lisbon', corner)
    expect(html).toContain(`>${cornerLabels('lisbon')[corner]}</h2>`)
    expect(html).toContain('Повернутися до зали')
    expect(html).toContain('receipt')
    expect(html).toContain('action content')
    expect(html).not.toContain('class="inn-spot"')
  })
})
