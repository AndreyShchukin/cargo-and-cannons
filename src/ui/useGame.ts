import { useState } from 'react'
import { GOODS, type GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { WORKSHOP_IDS, WORKSHOPS, type WorkshopId } from '../data/workshops.ts'
import type { BuyWorkshopError, ProductionReport, StorageError } from '../engine/production.ts'
import type { TradeError } from '../engine/trade.ts'
import {
  buyGoods,
  buyWorkshopHere,
  createGame,
  passDay,
  storeGoodsHere,
  takeGoodsHere,
  type EstateOutcome,
  sailTo,
  sellGoods,
  type GameState,
  type TradeOutcome,
  type Voyage,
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

const BUY_WORKSHOP_ERROR_TEXT = {
  'wrong-port': 'Цю майстерню можна купити лише в її порту.',
  'already-owned': 'Ця майстерня вже твоя.',
  'not-enough-gold': 'Не вистачає грошей на майстерню.',
} as const satisfies Record<BuyWorkshopError, string>

const STORAGE_ERROR_TEXT = {
  'invalid-quantity': 'Вкажи кількість — ціле число більше нуля.',
  'no-warehouse': 'У цьому порту в тебе немає складу.',
  'not-enough-cargo': 'У трюмі немає стільки товару.',
  'not-enough-warehouse-space': 'На складі немає стільки місця.',
  'not-enough-stored': 'На складі немає стільки товару.',
  'not-enough-hold-space': 'У трюмі немає стільки місця.',
} as const satisfies Record<StorageError, string>

/** «Винокурня зробила 10 од. бренді», or undefined when nothing was made. */
export const describeProduction = (made: ProductionReport): string | undefined => {
  const parts = WORKSHOP_IDS.flatMap((workshopId) => {
    const units = made[workshopId]
    if (!units) return []
    const workshop = WORKSHOPS[workshopId]
    return [`${workshop.name} зробила ${formatAmount(units)} од. «${GOODS[workshop.output].name}»`]
  })
  return parts.length > 0 ? parts.join('; ') : undefined
}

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

/** A voyage being shown on the map; the world only changes when it ends. */
export type SailingVoyage = Voyage & { arrival: GameState; made: ProductionReport }

export const useGame = () => {
  const [game, setGame] = useState<GameState>(() => createGame(randomSeed()))
  const [notice, setNotice] = useState<Notice | undefined>(undefined)
  const [sailing, setSailing] = useState<SailingVoyage | undefined>(undefined)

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

  const applyEstate = <E extends string>(
    outcome: EstateOutcome<E>,
    errorText: Record<E, string>,
    success: string,
  ) => {
    if (!outcome.ok) {
      setNotice({ tone: 'error', text: errorText[outcome.error] })
      return
    }
    setGame(outcome.state)
    setNotice({ tone: 'info', text: success })
  }

  const buyWorkshop = (workshopId: WorkshopId) =>
    applyEstate(
      buyWorkshopHere(game, workshopId),
      BUY_WORKSHOP_ERROR_TEXT,
      `${WORKSHOPS[workshopId].name} тепер твоя, і склад у цьому порту теж. Вивантаж сировину на склад.`,
    )

  const store = (goodId: GoodId, quantity: number) =>
    applyEstate(
      storeGoodsHere(game, goodId, quantity),
      STORAGE_ERROR_TEXT,
      `На склад: ${GOODS[goodId].name}, ${formatAmount(quantity)} од.`,
    )

  const take = (goodId: GoodId, quantity: number) =>
    applyEstate(
      takeGoodsHere(game, goodId, quantity),
      STORAGE_ERROR_TEXT,
      `У трюм зі складу: ${GOODS[goodId].name}, ${formatAmount(quantity)} од.`,
    )

  const nextDay = () => {
    const { state, made } = passDay(game)
    setGame(state)
    const production = describeProduction(made)
    setNotice(production ? { tone: 'info', text: `За день: ${production}.` } : undefined)
  }

  /** Sets sail; the ship is at sea until `arrive` is called. */
  const sail = (portId: PortId) => {
    if (sailing) return
    const outcome = sailTo(game, portId)
    if (!outcome.ok) return
    setSailing({ ...outcome.voyage, arrival: outcome.state, made: outcome.made })
    setNotice(undefined)
  }

  const arrive = () => {
    if (!sailing) return
    setGame(sailing.arrival)
    setSailing(undefined)
    const production = describeProduction(sailing.made)
    setNotice({
      tone: 'info',
      text: `Прибули: ${PORTS[sailing.to].name}. ${formatDays(sailing.days)} у морі.${
        production ? ` Поки ти плавав: ${production}.` : ''
      }`,
    })
  }

  return { game, notice, sailing, buy, sell, buyWorkshop, store, take, nextDay, sail, arrive }
}
