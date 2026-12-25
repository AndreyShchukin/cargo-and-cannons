import type { GoodId } from '../data/goods.ts'
import { LICENCE_STATE } from '../data/licences.ts'
import { afterSmuggling } from '../engine/licences.ts'
import { standingWith, type Reputation } from '../engine/reputation.ts'
import { dockedPort, tradeRightHere, type GameState } from '../state/game.ts'

/** Where bought goods go and sold ones come from: the hold or the warehouse here. */
export type TradeVia = 'hold' | 'store'

export type MarketOrder = {
  side: 'buy' | 'sell'
  via: TradeVia
  goodId: GoodId
  quantity: number
  total: number
}

const signed = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value)

/** Use the engine's clamped result both for the preview and at the reputation floor. */
export const standingChange = (before: Reputation, after = afterSmuggling(before)) => {
  const from = standingWith(before, LICENCE_STATE)
  const to = standingWith(after, LICENCE_STATE)
  return { from: signed(from), to: signed(to), delta: signed(to - from) }
}

export const smugglingReceipt = (before: Reputation, after: Reputation) => {
  const { delta, from, to } = standingChange(before, after)
  return delta === '0'
    ? `Контрабанда · Іспанія ${to} (мінімум)`
    : `Контрабанда · Іспанія ${from} → ${to}`
}

export const needsSmugglingConfirmation = (game: GameState, confirmed: boolean) => {
  const port = dockedPort(game)
  return !confirmed && !!port && tradeRightHere(game, port) === 'smuggling'
}
