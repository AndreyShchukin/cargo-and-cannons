import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { STARTING_GOLD } from '../src/data/player.ts'
import { SHIP_TYPES, STARTING_SHIP_TYPE } from '../src/data/ships.ts'
import { createGame, toPort, type GameState } from '../src/state/game.ts'
import { CabinScene } from '../src/ui/CabinScene.tsx'
import { formatDucats } from '../src/ui/format.ts'
import { StartScreen } from '../src/ui/StartScreen.tsx'

const noop = () => {}
const cabin = (saved?: GameState) =>
  renderToStaticMarkup(createElement(StartScreen, { saved, onStart: noop, onContinue: noop }))
const game = createGame(7, { captainName: 'Мартін Вега', shipName: 'Аврора' })

describe('captain’s cabin', () => {
  it('offers only the chart before the first voyage and describes the real starting loadout', () => {
    const html = cabin()
    expect(html.match(/<button /g)).toHaveLength(1)
    expect(html).toContain('aria-label="Нове плавання: нова гра"')
    expect(html).toContain('aria-describedby="chart-hint"')
    expect(html).toContain(SHIP_TYPES[STARTING_SHIP_TYPE].name.toLowerCase())
    expect(html).toContain(formatDucats(STARTING_GOLD))
    expect(html).not.toContain('Продовжити')
    expect(html).not.toContain('log.webp')
  })

  it('lets a returning captain choose either object and identifies the save in the log', () => {
    const html = cabin({
      ...game, day: 58, location: toPort('salvador'), player: { ...game.player, gold: 12_750 },
    })
    expect(html.match(/<button /g)).toHaveLength(2)
    expect(html).toContain('aria-label="Продовжити: капітан Мартін Вега, день 58"')
    expect(html).toContain('aria-describedby="log-hint"')
    expect(html).toContain('Нове плавання')
    expect(html).toContain('День 58')
    expect(html).toContain(`${SHIP_TYPES[game.ship.type].name} «Аврора» · Сальвадор · ${formatDucats(12_750)}`)
  })

  it('shows a voyage at sea without inventing a port', () => {
    const html = cabin({ ...game, location: { kind: 'sea', at: { lat: 45, lon: -12 } } })
    expect(html).toContain('відкрите море')
  })

  it('removes both controls from keyboard navigation while setting up a new game', () => {
    const html = renderToStaticMarkup(createElement(CabinScene, {
      saved: game, onContinue: noop, onNewGame: noop, isSettingUp: true,
    }))
    expect(html).not.toContain('<button')
    expect(html).not.toContain('chart-hint')
    expect(html).not.toContain('log-hint')
  })
})
