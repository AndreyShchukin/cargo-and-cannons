import { useState } from 'react'
import { GOODS, type GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import type { TradeError } from '../engine/trade.ts'
import {
  advanceDay,
  buyGoods,
  createGame,
  sailTo,
  sellGoods,
  type GameState,
  type TradeOutcome,
} from '../state/game.ts'
import { formatAmount, formatDays, formatDucats, formatSignedDucats } from './format.ts'

export type Notice = { tone: 'info' | 'profit' | 'loss' | 'error'; text: string }

const TRADE_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'not-enough-gold': 'Не вистачає грошей.',
  'not-enough-hold-space': 'У трюмі немає стільки місця.',
  'not-enough-stock': 'У порту немає стільки товару.',
  'not-enough-cargo': 'У трюмі немає стільки товару.',
} as const satisfies Record<TradeError, string>

const buyNotice = (goodId: GoodId, quantity: number, total: number): Notice => ({
  tone: 'info',
  text: `Куплено: ${GOODS[goodId].name}, ${formatAmount(quantity)} од. за ${formatDucats(total)}.`,
})

const sellNotice = (goodId: GoodId, quantity: number, total: number, profit: number): Notice => ({
  tone: profit >= 0 ? 'profit' : 'loss',
  text: `Продано: ${GOODS[goodId].name}, ${formatAmount(quantity)} од. за ${formatDucats(total)}. ${
    profit >= 0 ? 'Прибуток' : 'Збиток'
  }: ${formatSignedDucats(Math.round(profit))}.`,
})

const randomSeed = (): number => Math.floor(Math.random() * 2 ** 32)

export const useGame = () => {
  const [game, setGame] = useState<GameState>(() => createGame(randomSeed()))
  const [notice, setNotice] = useState<Notice | undefined>(undefined)

  const applyTrade = (
    outcome: TradeOutcome,
    describe: (o: { total: number; profit: number }) => Notice,
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: TRADE_ERROR_TEXT[outcome.error] })
      return
    }
    setGame(outcome.state)
    setNotice(describe(outcome))
  }

  const buy = (goodId: GoodId, quantity: number) =>
    applyTrade(buyGoods(game, goodId, quantity), ({ total }) => buyNotice(goodId, quantity, total))

  const sell = (goodId: GoodId, quantity: number) =>
    applyTrade(sellGoods(game, goodId, quantity), ({ total, profit }) =>
      sellNotice(goodId, quantity, total, profit),
    )

  const nextDay = () => {
    setGame(advanceDay)
    setNotice(undefined)
  }

  /** Sets sail and arrives at once; returns whether the ship left. */
  const sail = (portId: PortId): boolean => {
    const outcome = sailTo(game, portId)
    if (!outcome.ok) return false
    setGame(outcome.state)
    setNotice({
      tone: 'info',
      text: `Прибули: ${PORTS[portId].name}. ${formatDays(outcome.voyage.days)} у морі.`,
    })
    return true
  }

  return { game, notice, buy, sell, nextDay, sail }
}
