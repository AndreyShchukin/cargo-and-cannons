import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LICENCE_BASE_PRICE } from '../src/data/licences.ts'
import type { PortId } from '../src/data/ports.ts'
import {
  buyGoods, buyGoodsToStore, buyLicenceHere, buyWarehouseHere, createGame,
  planVoyage, sellGoods, sellGoodsFromStore, toPort, type GameState,
} from '../src/state/game.ts'
import { formatDucats } from '../src/ui/format.ts'
import { GoodCard } from '../src/ui/GoodCard.tsx'
import { LicenceDialog, MapTradeNote, SmugglingDialog, TradeBadge } from '../src/ui/Licence.tsx'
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
  renderToStaticMarkup(createElement(LicenceDialog, { game: state, portId, onBuyLicence: noop, onCancel: noop }))
const card = (state: GameState, via: MarketOrder['via'] = 'hold') =>
  renderToStaticMarkup(createElement(GoodCard, {
    game: state, portId: 'salvador', goodId: 'sugar', via, onTrade: noop,
  }))
const order: MarketOrder = { side: 'buy', via: 'hold', goodId: 'sugar', quantity: 10, total: 464 }
const dialog = (state: GameState, pending: MarketOrder = order) =>
  renderToStaticMarkup(createElement(SmugglingDialog, {
    game: state, portId: 'salvador', order: pending, onConfirm: noop, onCancel: noop, onBuyLicence: noop,
  }))

describe('colonial market', () => {
  it('keeps the fees and friendship threshold in a closed disclosure in the licence window', () => {
    const html = note(game)
    expect(html).toContain('licence.webp')
    expect(html).toContain('Торгова ліцензія')
    expect(html).toContain('365 днів')
    expect(html).toContain('Придбати ліцензію')
    expect(html).toContain(formatDucats(LICENCE_BASE_PRICE))
    expect(html).not.toContain('Надбавка за репутацію')
    expect(html).not.toContain('<details open')
    const terms = html.split('<details')[1]?.split('</details>')[0]
    expect(terms).toContain('Кожен бал репутації з Іспанією знижує ціну на 80 дукатів')
    expect(terms).toContain('Від +25 можна торгувати без ліцензії')
    expect(terms).toContain('Репутація з Іспанією −1 за угоду')
    expect(terms).toContain('націнкою 20%')
    expect(terms).toContain('ще 20%')
    expect(terms).toContain('конфіскувати')
  })

  it('shows just the badge, keeping the risk accessible on both transaction buttons', () => {
    const badge = renderToStaticMarkup(createElement(TradeBadge, {
      game, portId: 'salvador', onBuyLicence: noop,
    }))
    expect(badge).toContain('aria-haspopup="dialog"')
    expect(badge).toContain('Контрабанда')
    expect(badge).not.toContain('<dialog')
    expect(badge).not.toContain('365 днів')
    expect(card(game).match(/aria-label="[^"]*Контрабанда/g)).toHaveLength(2)
    expect(card(game).replace(/<[^>]*>/g, '')).not.toContain('Контрабанда')
  })

  it('asks only for unconfirmed smuggling and respects the exact friendship boundary', () => {
    const almost = { ...game, reputation: { spain: 24 } }
    const friend = { ...game, reputation: { spain: 25 } }
    expect(needsSmugglingConfirmation(almost, false)).toBe(true)
    expect(needsSmugglingConfirmation(almost, true)).toBe(false)
    expect(needsSmugglingConfirmation(friend, false)).toBe(false)
    expect(note(friend)).toContain('Друг Іспанії')
    expect(note(friend)).not.toContain('Придбати ліцензію')
    expect(card(friend)).not.toContain('Контрабанда')
    expect(note(game, 'lisbon')).toBe('')
    expect(needsSmugglingConfirmation({ ...game, location: toPort('lisbon') }, false)).toBe(false)
  })

  it('shows the last covered day, renewal and expiry across the crown’s colonies', () => {
    const licensed = step(buyLicenceHere(game))
    expect(note(game, 'goa')).toContain('Португальська Індія')
    expect(note(licensed, 'goa')).toContain('До 365-го дня включно')
    expect(note(licensed)).toContain('Ще на 365 днів')
    expect(note(step(buyLicenceHere(licensed)))).toContain('До 730-го дня включно')
    expect(needsSmugglingConfirmation({ ...licensed, day: 365 }, false)).toBe(false)
    const expired = { ...licensed, day: 366 }
    expect(needsSmugglingConfirmation(expired, false)).toBe(true)
    expect(note(expired)).toContain('Ліцензія спливла')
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
    const poor = { ...game, player: { ...game.player, gold: LICENCE_BASE_PRICE - 10 } }
    expect(note(poor)).toContain('Бракує 10 дукатів')
    expect(note(poor).match(/ disabled=""/g)).toHaveLength(1)
    expect(dialog(poor)).not.toContain(' disabled=""')
    expect(note({ ...game, player: { ...game.player, gold: LICENCE_BASE_PRICE } })).not.toContain(' disabled=""')
  })

  it('previews the remaining travel funds only when at least half the purse is at stake', () => {
    const withGold = (gold: number) => ({
      ...game, reputation: { spain: -1 }, player: { ...game.player, gold },
    })
    expect(note(withGold(8_079))).not.toContain('На вантаж і рейс')
    expect(note(withGold(8_080))).toContain('<strong>0 дукатів</strong>')
    expect(note(withGold(8_580))).toContain('500 дукатів')
    expect(note(withGold(16_160))).toContain('На вантаж і рейс')
    expect(note(withGold(16_161))).not.toContain('На вантаж і рейс')
    expect(step(buyLicenceHere(withGold(8_580))).player.gold).toBe(500)
  })

  it('quotes the same surcharge or discount for buying, renewing and planning a voyage', () => {
    for (const [spain, price, label] of [
      [-25, 10_000, 'Надбавка'], [10, 7_200, 'Знижка'],
    ] as const) {
      const state = { ...game, reputation: { spain }, player: { ...game.player, gold: price - 1 } }
      const route = renderToStaticMarkup(createElement(LicenceDialog, {
        game: state, portId: 'goa', days: 30, onCancel: noop,
      }))
      for (const html of [note(state), note({ ...state, licenceUntil: 300 }), route]) {
        expect(html).toContain(formatDucats(price))
        expect(html).toContain(label + ' за репутацію')
      }
      expect(note(state)).toContain('Бракує 1 дукат')
      expect(note(state)).toContain(' disabled=""')
      expect(note({ ...state, player: { ...state.player, gold: price } })).not.toContain(' disabled=""')
    }
  })

  it('previews the selected transaction and explains why a legal import still costs standing', () => {
    const buy = dialog(game)
    expect(buy).toContain('smugglers.webp')
    expect(buy).toContain('Купівля у трюм')
    expect(buy).toContain('Цукор × 10')
    expect(buy).toContain('464')
    expect(buy).not.toContain('365 днів')
    expect(buy).toContain('0 → −1')
    expect(buy).toContain('відібрати товар')
    expect(buy).toContain('Купити нелегально')
    expect(buy).toContain('Про ліцензію')
    expect(buy).toContain('Скасувати')
    const sale = dialog(game, { ...order, side: 'sell', via: 'store', goodId: 'wine' })
    expect(sale).toContain('Продаж зі складу')
    expect(sale).toContain('Продати нелегально')
    expect(sale).toContain('Вино')
    expect(sale).toContain('продаж легального вантажу')
    expect(sale).not.toContain('відібрати товар')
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
      expect(smugglingReceipt(a.reputation, b.reputation)).toContain('Контрабанда · Іспанія')
    }
    expect(smugglingReceipt(bought.reputation, sold.reputation)).toContain('0 → −1')
  })

  it('does not report a fictitious loss at the reputation floor', () => {
    const before = { ...game, reputation: { spain: -100 } }
    const after = step(buyGoods(before, 'sugar', 1))
    expect(dialog(before)).toContain('−100 → −100')
    expect(smugglingReceipt(before.reputation, after.reputation)).toContain('−100 (мінімум)')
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
      expect(html).toContain('Контрабанда')
      expect(html).not.toContain(formatDucats(LICENCE_BASE_PRICE))
    }
    expect(tooltip).toContain('ціни відомі лише з чуток')
    expect(panel).toContain('ціни невідомі')
    expect(panel).not.toContain('<table')
  })

  it('warns about expiry on arrival and gives friendship priority', () => {
    const licensed = step(buyLicenceHere(game))
    const render = (state: GameState, days: number) =>
      renderToStaticMarkup(createElement(MapTradeNote, { game: state, portId: 'goa', days }))
    expect(render(licensed, 364)).toContain('Є ліцензія')
    expect(render(licensed, 365)).toContain('Ліцензія спливе до прибуття')
    expect(render({ ...licensed, reputation: { spain: 25 } }, 365)).toContain('Друг Іспанії')
  })

  it('does not offer a remote purchase from the route panel', () => {
    const html = renderToStaticMarkup(createElement(LicenceDialog, {
      game: start, portId: 'salvador', days: 20, onCancel: noop,
    }))
    expect(html).toContain(formatDucats(LICENCE_BASE_PRICE))
    expect(html).toContain('Зрозуміло')
    expect(html).not.toContain('Придбати ліцензію')
  })
})
