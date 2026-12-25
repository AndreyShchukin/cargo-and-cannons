import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { PortId } from '../src/data/ports.ts'
import { dailyBudget } from '../src/engine/budget.ts'
import { RUMOUR_PRICE, sailorsIn, tradeTips } from '../src/engine/rumours.ts'
import {
  buyGoods,
  createGame,
  hearRumour,
  planVoyage,
  sellGoods,
  START_PORTS,
  toPort,
  type GameState,
} from '../src/state/game.ts'
import { tavernVoyage } from '../src/state/tavern.ts'
import { formatSignedDucats } from '../src/ui/format.ts'
import { barGuestsAt } from '../src/ui/bar/barGuests.ts'
import { BarTalk } from '../src/ui/bar/BarTalk.tsx'

const opening = (startPort: PortId) => {
  const game = createGame(1, { startPort })
  const [to] = sailorsIn(startPort, 1)
  if (!to) throw new Error('Missing first table')
  const heard = hearRumour(game, to)
  if (!heard.ok) throw new Error(heard.error)
  const voyage = tavernVoyage(heard.state, to)
  if (!voyage?.tip) throw new Error(`Missing first voyage from ${startPort}`)
  return { to, heard: heard.state, voyage, tip: voyage.tip }
}

describe('the first voyage', () => {
  it.each(START_PORTS)('can actually buy the quoted lot from %s and cover the trip', (from) => {
    const { to, heard, voyage, tip } = opening(from)
    expect(voyage.first).toBe(true)
    expect(voyage.days).toBeLessThanOrEqual(24)
    expect(voyage.days).toBeLessThanOrEqual(voyage.food)
    // Ten hands at 2 ducats and the hoy's upkeep.
    const daily = dailyBudget(heard).costs.reduce((sum, line) => sum + line.amount, 0)
    expect(daily).toBe(22)
    expect(voyage.expenses).toBe(daily * voyage.days)
    expect(voyage.reserve).toBe(3 * daily)
    const bought = buyGoods(heard, tip.goodId, tip.quantity)
    if (!bought.ok) throw new Error(bought.error)
    expect(bought.total).toBe(tip.cost)
    expect(bought.state.player.gold).toBeGreaterThanOrEqual(voyage.expenses + voyage.reserve)
    const sold = sellGoods({ ...bought.state, location: toPort(to) }, tip.goodId, tip.quantity)
    if (!sold.ok) throw new Error(sold.error)
    expect(sold.total).toBe(tip.revenue)
    expect(tip.net).toBe(sold.total - bought.total - voyage.expenses - RUMOUR_PRICE)
    expect(tip.net).toBeGreaterThan(0)
  })

  it.each([
    ['gdansk', 'grain', 'wood'],
    ['lubeck', 'salt', 'furs'],
  ] as const)('ranks affordable lots instead of unit margins in %s', (from, unit, lot) => {
    const { heard, to, tip } = opening(from)
    const tips = tradeTips(
      { portId: from, stocks: heard.market[from] },
      { portId: to, stocks: heard.market[to] },
    )
    expect(tips[0]?.goodId).toBe(unit)
    expect(tip.goodId).toBe(lot)
  })

  it('uses only the report, respects the remaining purse and will not recommend a loss', () => {
    const { to, heard, voyage, tip } = opening('lisbon')
    const market = { ...heard.market, [to]: { ...heard.market[to], wine: 900 } }
    expect(tavernVoyage({ ...heard, market }, to)?.tip).toEqual(tip)
    const quote = (gold: number) =>
      tavernVoyage({ ...heard, player: { ...heard.player, gold } }, to)?.tip
    expect(quote(600)?.quantity).toBeLessThan(tip.quantity)
    expect(quote(voyage.expenses + voyage.reserve + 20)).toBeUndefined()
    expect(quote(0)).toBeUndefined()
    const full = buyGoods(heard, tip.goodId, tip.quantity)
    if (!full.ok) throw new Error(full.error)
    expect(tavernVoyage(full.state, to)?.tip).toBeUndefined()
    const { heard: amsterdam } = opening('amsterdam')
    const packed = buyGoods(amsterdam, 'fish', 100)
    if (!packed.ok) throw new Error(packed.error)
    expect(tavernVoyage(packed.state, 'antwerp')?.tip).toBeUndefined()
  })

  it('respects the 24-day limit, provisions and minimum crew', () => {
    const { to, heard } = opening('madeira')
    const plan = planVoyage(heard, toPort(to))
    if (!plan) throw new Error('No route')
    const atSpeed = (days: number) =>
      tavernVoyage({ ...heard, shipSpeed: plan.path.distance / (days - 0.5) }, to)
    expect(atSpeed(24)?.tip).toBeDefined()
    expect(atSpeed(25)?.tip).toBeUndefined()
    expect(tavernVoyage({ ...heard, stores: { provisions: 0 } }, to)?.tip).toBeUndefined()
    const crew = { ...heard.crew, sailors: 5 }
    expect(tavernVoyage({ ...heard, crew }, to)?.tip).toBeUndefined()
  })

  it('keeps distinct sailors in Lisbon and resumes the usual draw on day two', () => {
    expect(sailorsIn('lisbon', 1)).toEqual(['madeira', 'london'])
    expect(sailorsIn('lisbon', 2)).toEqual(['madeira', 'seville'])
    expect(tavernVoyage({ ...createGame(1), day: 2 }, 'seville')).toBeUndefined()
  })

  it('shows passage risks before payment and the forecast only after the round', () => {
    const nothing = () => {}
    const bar = (game: GameState) =>
      barGuestsAt(game, 'lisbon')
        .map((guest) =>
          renderToStaticMarkup(
            createElement(BarTalk, {
              game,
              portId: 'lisbon',
              guest,
              onHear: nothing,
              onPayPilot: nothing,
              onPayDiver: nothing,
              onTellTale: nothing,
              onDeal: nothing,
              onCollectWager: nothing,
              onLeave: nothing,
            }),
          ),
        )
        .join('')
    const html = bar(createGame(1))
    expect(html).toContain('Перший рейс · 7 днів')
    expect(html).toContain('Провіанту на 30 днів')
    expect(html).not.toContain('не вистачить')
    expect(html).not.toContain('Прогноз після витрат')
    const { heard, tip } = opening('lisbon')
    const paid = bar(heard)
    expect(paid).toContain('Вино × 63')
    expect(paid).toContain(formatSignedDucats(tip.net))
    expect(paid).toContain('Пригостити')
    expect(bar({ ...heard, day: 2 })).not.toContain('Перший рейс')
  })
})
