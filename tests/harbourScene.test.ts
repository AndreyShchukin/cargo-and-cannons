import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { hasBank } from '../src/data/bank.ts'
import { OPEN_PORT_IDS, PORT_IDS, type PortId } from '../src/data/ports.ts'
import { HarbourScene } from '../src/ui/HarbourScene.tsx'
import { quayArt } from '../src/ui/quayArt.ts'
import { artPortOf } from '../src/ui/sceneStandIns.ts'

const harbour = (portId: PortId) =>
  renderToStaticMarkup(createElement(HarbourScene, { portId, onPick: () => {} }))

describe('illustrated harbour', () => {
  it('resolves the intended city, water, tender and six selectable images for every port', () => {
    for (const id of PORT_IDS) {
      const { skyline, boat, water, buildings } = quayArt(id)
      expect(skyline).toContain(`/ports/${artPortOf(id)}.webp`)
      expect(boat).toContain('/boat.webp')
      expect(water).toContain('/quay.webp')
      expect(new Set(Object.values(buildings)).size).toBe(6)
      for (const src of Object.values(buildings)) expect(src).toMatch(/\.webp$/)
    }
  })

  it('adapts buildings and foliage to the port', () => {
    expect(quayArt('lisbon').buildings.tavern).toContain('southern-tavern')
    expect(quayArt('amsterdam').buildings.shipyard).toContain('northern-shipyard')
    expect(quayArt('amsterdam').palms).toBeUndefined()
    expect(quayArt('alexandria').buildings.market).toContain('eastern-market')
    expect(quayArt('salvador').palms).toContain('/palms.webp')
  })

  it('pairs each illustration and its sign in one labelled native button', () => {
    const html = harbour('lisbon')
    expect(html.match(/<button /g)).toHaveLength(6)
    for (const label of ['Таверна', 'Ринок', 'Банк', 'Господарство', 'Верф', 'Вийти в море']) {
      expect(html).toMatch(new RegExp(`<button [^>]*aria-label="${label}"><img [^>]+><span class="quay-caption">${label}</span></button>`))
    }
  })

  it('explains a missing bank and only enables banks in towns that have one', () => {
    for (const id of OPEN_PORT_IDS) {
      const buttons = harbour(id).match(/<button [^>]*>/g) ?? []
      const bank = buttons.find((tag) => tag.includes('data-place="bank"'))
      expect(bank).toBeDefined()
      expect(buttons.filter((tag) => tag.includes('disabled'))).toEqual(hasBank(id) ? [] : [bank])
      if (!hasBank(id)) expect(bank).toContain('Банк, немає в порту')
    }
  })
})
