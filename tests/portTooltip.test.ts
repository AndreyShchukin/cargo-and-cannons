import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { buyGoods, createGame, hearRumour, sellGoods, toPort } from '../src/state/game.ts'
import { PortTooltip } from '../src/ui/map/PortTooltip.tsx'
import { formatSignedDucats } from '../src/ui/format.ts'

it('quotes the whole hold at remembered prices even after the distant market changes', () => {
  const heard = hearRumour(createGame(1), 'london')
  if (!heard.ok) throw new Error(heard.error)
  const bought = buyGoods(heard.state, 'wine', 60)
  if (!bought.ok) throw new Error(bought.error)
  const original = bought.state
  const sale = sellGoods({ ...original, location: toPort('london') }, 'wine', 60)
  if (!sale.ok) throw new Error(sale.error)
  const game = {
    ...original,
    market: { ...original.market, london: { ...original.market.london, wine: 900 } },
  }
  const html = renderToStaticMarkup(createElement(PortTooltip, { game, portId: 'london' }))
  expect(html).toContain(formatSignedDucats(Math.round(sale.profit)))
})
