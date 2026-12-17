import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { PortId } from '../src/data/ports.ts'
import {
  buyGoods, buyGoodsToStore, buyLicenceHere, buyWarehouseHere, createGame,
  planVoyage, sellGoods, sellGoodsFromStore, toPort, type GameState,
} from '../src/state/game.ts'
import { GoodCard } from '../src/ui/GoodCard.tsx'
import { LicenceNote, MapTradeNote, SmugglingDialog, TradeBadge } from '../src/ui/Licence.tsx'
import { HoldCard } from '../src/ui/map/HoldCard.tsx'
import { shipVitals } from '../src/ui/map/hudModel.ts'
import { PortTooltip } from '../src/ui/map/PortTooltip.tsx'
import { VoyagePanel } from '../src/ui/map/VoyagePanel.tsx'
import {
  needsSmugglingConfirmation, smugglingReceipt, standingChange, type MarketOrder,
} from '../src/ui/marketTrade.ts'

const start = createGame(7)
const game: GameState = {
  ...start, location: toPort('salvador'), player: { ...start.player, gold: 20_000 },
}
const step = (result: { ok: true; state: GameState } | { ok: false; error: string }) => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const noop = () => {}
const note = (state: GameState, portId: PortId = 'salvador') =>
  renderToStaticMarkup(createElement(LicenceNote, { game: state, portId, onBuyLicence: noop }))
const card = (state: GameState, via: MarketOrder['via'] = 'hold') =>
  renderToStaticMarkup(createElement(GoodCard, {
    game: state, portId: 'salvador', goodId: 'sugar', via, onTrade: noop,
  }))
const order: MarketOrder = { side: 'buy', via: 'hold', goodId: 'sugar', quantity: 10, total: 464 }
const dialog = (state: GameState, pending: MarketOrder = order) =>
  renderToStaticMarkup(createElement(SmugglingDialog, {
    game: state, order: pending, onConfirm: noop, onCancel: noop, onBuyLicence: noop,
  }))

describe('colonial market', () => {
  it('explains the crown, cost, risk and both legal options in Salvador', () => {
    const html = note(game)
    expect(html).toContain('Нелегальна торгівля')
    expect(html).toContain('Сальвадор')
    expect(html).toContain('з Іспанією від +25')
    expect(html).toContain('Репутація −1 за угоду')
    expect(html).toContain('націнкою 20%')
    expect(html).toContain('ще 20%')
    expect(html).toContain('конфіскувати')
    expect(html).toContain('Придбати ліцензію · 500')
    expect(html).toContain('365 днів')
  })

  it('asks only for unconfirmed smuggling and respects the exact friendship boundary', () => {
    const almost = { ...game, reputation: { spain: 24 } }
    const friend = { ...game, reputation: { spain: 25 } }
    expect(needsSmugglingConfirmation(almost, false)).toBe(true)
    expect(needsSmugglingConfirmation(almost, true)).toBe(false)
    expect(needsSmugglingConfirmation(friend, false)).toBe(false)
    expect(note(friend)).toContain('друг Іспанії')
    expect(note(friend)).not.toContain('<button')
    expect(card(friend)).not.toContain('Контрабанда')
    expect(note(game, 'lisbon')).toBe('')
    expect(needsSmugglingConfirmation({ ...game, location: toPort('lisbon') }, false)).toBe(false)
  })

  it('shows the last covered day, renewal and expiry across the crown’s colonies', () => {
    const licensed = step(buyLicenceHere(game))
    expect(note(game, 'goa')).toContain('Португальська Індія')
    expect(note(licensed, 'goa')).toContain('до 365-го дня включно')
    expect(note(licensed)).toContain('Продовжити ліцензію')
    expect(note(step(buyLicenceHere(licensed)))).toContain('до 730-го дня включно')
    expect(needsSmugglingConfirmation({ ...licensed, day: 365 }, false)).toBe(false)
    const expired = { ...licensed, day: 366 }
    expect(needsSmugglingConfirmation(expired, false)).toBe(true)
    expect(note(expired)).toContain('ліцензія спливла')
  })

  it('updates the persistent market badge without implying that old contraband is cleared', () => {
    const badge = (state: GameState) =>
      renderToStaticMarkup(createElement(TradeBadge, { game: state, portId: 'salvador' }))
    const bought = step(buyGoods(game, 'sugar', 5))
    expect(badge(bought)).toContain('Контрабанда')
    expect(badge(step(buyLicenceHere(bought)))).toContain('Є ліцензія')
    expect(badge({ ...bought, reputation: { spain: 25 } })).toContain('Друг Іспанії')
  })

  it('shows the shortfall and disables only the licence purchase when gold is short', () => {
    const poor = { ...game, player: { ...game.player, gold: 490 } }
    for (const html of [note(poor), dialog(poor)]) {
      expect(html).toContain('Бракує 10 дукатів')
      expect(html.match(/ disabled=""/g)).toHaveLength(1)
    }
    expect(dialog({ ...game, player: { ...game.player, gold: 500 } })).not.toContain(' disabled=""')
  })

  it('previews the selected transaction and explains why a legal import still costs standing', () => {
    const buy = dialog(game)
    expect(buy).toContain('Купівля у трюм · Цукор × 10')
    expect(buy).toContain('464 дукати')
    expect(buy).toContain('0 → −1')
    expect(buy).toContain('конфіскувати')
    expect(buy).toContain('Торгувати нелегально')
    expect(buy).toContain('Скасувати')
    const sale = dialog(game, { ...order, side: 'sell', via: 'store', goodId: 'wine' })
    expect(sale).toContain('Продаж зі складу · Вино')
    expect(sale).toContain('продаж легального вантажу')
    expect(sale).not.toContain('конфіскувати')
  })

  it.each(['hold', 'store'] as const)('matches actual buy and sale penalties via %s', (via) => {
    const before = step(buyWarehouseHere({ ...game, reputation: { spain: 1 } }))
    const buy = via === 'hold' ? buyGoods : buyGoodsToStore
    const sell = via === 'hold' ? sellGoods : sellGoodsFromStore
    const bought = step(buy(before, 'sugar', 10))
    const sold = step(sell(bought, 'sugar', 10))
    expect(card(before, via)).toContain('Контрабанда · репутація з Іспанією −1')
    expect(card(bought, via)).toContain('Контрабанда · 10 од.')
    expect(card(sold, via)).not.toContain('Контрабанда · 10 од.')
    for (const [a, b] of [[before, bought], [bought, sold]] as const) {
      expect(standingChange(a.reputation)).toEqual(standingChange(a.reputation, b.reputation))
      expect(smugglingReceipt(a.reputation, b.reputation)).toContain('−1 через контрабанду')
    }
    expect(smugglingReceipt(bought.reputation, sold.reputation)).toContain('Тепер −1')
  })

  it('does not report a fictitious loss at the reputation floor', () => {
    const before = { ...game, reputation: { spain: -100 } }
    const after = step(buyGoods(before, 'sugar', 1))
    expect(dialog(before)).toContain('−100 → −100')
    expect(smugglingReceipt(before.reputation, after.reputation)).toContain('вже на мінімумі')
  })

  it('keeps only the smuggled part of a mixed lot marked after licensing', () => {
    const licensed = step(buyLicenceHere(step(buyGoods(game, 'sugar', 5))))
    const mixed = step(buyGoods(licensed, 'sugar', 3))
    const hold = renderToStaticMarkup(createElement(HoldCard, { player: mixed.player, onClose: noop }))
    expect(hold).toContain('8 од.')
    expect(hold).toContain('Контрабанда · 5 од.')
    expect(card(mixed)).toContain('Контрабанда · 5 од.')
    expect(card(mixed)).not.toContain('репутація з Іспанією −1')
    const vital = shipVitals(mixed).find(v => v.id === 'hold')
    expect(vital?.alert).toBe('контрабанда')
    expect(vital?.hint.rows).toContainEqual({ label: 'Контрабанда', value: '5', tone: 'loss' })
    expect(shipVitals(game).find(v => v.id === 'hold')?.alert).toBeUndefined()
  })
})

describe('trade conditions before sailing', () => {
  it('warns on the map and route panel without revealing an unvisited market', () => {
    const target = toPort('salvador')
    const plan = planVoyage(start, target)
    expect(plan).toBeDefined()
    const tooltip = renderToStaticMarkup(createElement(PortTooltip, { game: start, portId: 'salvador' }))
    const panel = renderToStaticMarkup(createElement(VoyagePanel, { game: start, target, plan, onSail: noop }))
    for (const html of [tooltip, panel]) {
      expect(html).toContain('Ліцензія за 500 дукатів')
      expect(html).toContain('контрабанда (−1 за угоду)')
    }
    expect(tooltip).toContain('ціни відомі лише з чуток')
    expect(panel).toContain('ціни невідомі')
    expect(panel).not.toContain('<table')
  })

  it('checks validity on the arrival day and gives friendship priority', () => {
    const licensed = step(buyLicenceHere(game))
    const render = (state: GameState, days: number) =>
      renderToStaticMarkup(createElement(MapTradeNote, { game: state, portId: 'goa', days }))
    expect(render(licensed, 364)).toContain('чинна до 365-го дня')
    expect(render(licensed, 365)).toContain('на момент прибуття знадобиться нова')
    expect(render({ ...licensed, reputation: { spain: 25 } }, 365)).toContain('Друг Іспанії')
  })
})
