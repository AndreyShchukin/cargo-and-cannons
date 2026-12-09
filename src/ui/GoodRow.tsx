import { useState } from 'react'
import { GOODS, type GoodId } from '../data/goods.ts'
import { buyCost, sellRevenue } from '../engine/market.ts'
import { TRADE_SPREAD, maxBuyable, maxSellable, quoteBuy, quoteSell } from '../engine/trade.ts'
import type { PortId } from '../data/ports.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDucats, formatPercent, formatPrice } from './format.ts'

type GoodRowProps = {
  game: GameState
  portId: PortId
  goodId: GoodId
  onBuy: (goodId: GoodId, quantity: number) => void
  onSell: (goodId: GoodId, quantity: number) => void
}

const parseQuantity = (text: string): number => {
  const value = Number(text)
  return Number.isInteger(value) && value > 0 ? value : 0
}

export const GoodRow = ({ game, portId, goodId, onBuy, onSell }: GoodRowProps) => {
  const [quantityText, setQuantityText] = useState('10')
  const { market, player } = game
  const stock = market[portId][goodId]
  const lot = player.cargo[goodId]

  const unitBuyPrice = buyCost(goodId, stock, 1)
  const unitSellPrice = sellRevenue(goodId, stock, 1) * (1 - TRADE_SPREAD)
  const quantity = parseQuantity(quantityText)
  const buyLimit = maxBuyable(market, player, portId, goodId)
  const sellLimit = maxSellable(player, goodId)
  const canBuy = quantity > 0 && quantity <= buyLimit
  const canSell = quantity > 0 && quantity <= sellLimit
  const margin = lot.quantity > 0 ? unitSellPrice / lot.averageCost - 1 : undefined

  return (
    <tr className="border-t border-slate-700/60">
      <td className="py-2 pr-3 font-medium text-amber-100">{GOODS[goodId].name}</td>
      <td className="px-3 text-right tabular-nums">{formatPrice(unitBuyPrice)}</td>
      <td className="px-3 text-right tabular-nums">{formatPrice(unitSellPrice)}</td>
      <td className="px-3 text-right text-slate-400 tabular-nums">
        {formatAmount(Math.floor(stock))}
      </td>
      <td className="px-3 text-right tabular-nums">
        {lot.quantity > 0 ? formatAmount(lot.quantity) : '—'}
      </td>
      <td className="px-3 text-right tabular-nums">
        {margin === undefined ? (
          <span className="text-slate-500">—</span>
        ) : (
          <>
            {formatPrice(lot.averageCost)}{' '}
            <span className={margin >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              ({formatPercent(margin)})
            </span>
          </>
        )}
      </td>
      <td className="py-2 pl-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            step={1}
            value={quantityText}
            onChange={(event) => setQuantityText(event.target.value)}
            aria-label={`Кількість: ${GOODS[goodId].name}`}
            className="w-16 rounded border border-slate-600 bg-slate-800 px-2 py-1 text-right tabular-nums"
          />
          <button
            type="button"
            onClick={() => setQuantityText(String(buyLimit))}
            disabled={buyLimit === 0}
            className="w-20 rounded px-1.5 py-1 text-left text-xs whitespace-nowrap text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            title="Найбільше, що можна купити"
          >
            макс {formatAmount(buyLimit)}
          </button>
          <button
            type="button"
            onClick={() => setQuantityText(String(sellLimit))}
            disabled={sellLimit === 0}
            className="w-20 rounded px-1.5 py-1 text-left text-xs whitespace-nowrap text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            title="Увесь вантаж цього товару"
          >
            усе {formatAmount(sellLimit)}
          </button>
          <button
            type="button"
            onClick={() => onBuy(goodId, quantity)}
            disabled={!canBuy}
            className="w-48 rounded bg-sky-700 px-3 py-1 text-sm text-white hover:bg-sky-600 disabled:bg-slate-700 disabled:text-slate-400"
          >
            Купити{canBuy ? ` за ${formatDucats(quoteBuy(market, portId, goodId, quantity))}` : ''}
          </button>
          <button
            type="button"
            onClick={() => onSell(goodId, quantity)}
            disabled={!canSell}
            className="w-48 rounded bg-amber-700 px-3 py-1 text-sm text-white hover:bg-amber-600 disabled:bg-slate-700 disabled:text-slate-400"
          >
            Продати
            {canSell ? ` за ${formatDucats(quoteSell(market, portId, goodId, quantity))}` : ''}
          </button>
        </div>
      </td>
    </tr>
  )
}
