import { useState } from 'react'
import { GOODS, type GoodId } from '../data/goods.ts'
import { buyCost, sellRevenue } from '../engine/market.ts'
import { maxBuyable, maxSellable, quoteBuy, quoteSell } from '../engine/trade.ts'
import { tradeTerms } from '../engine/crew.ts'
import type { PortId } from '../data/ports.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatPercent, formatPrice } from './format.ts'
import { Barrel, Coin, Crates, GoodIcon } from './GoodIcon.tsx'
import { BUY_BUTTON, GAIN_TEXT, INK_INPUT, LOSS_TEXT, SELL_BUTTON } from './theme.ts'

type GoodCardProps = {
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

type StockLevel = 0 | 1 | 2 | 3

const STOCK_WORDS = ['немає', 'мало', 'є', 'багато'] as const satisfies Record<StockLevel, string>

/** How much the port holds next to what is normal for the good. */
const stockLevel = (goodId: GoodId, stock: number): StockLevel => {
  const share = stock / GOODS[goodId].referenceStock
  if (stock < 1) return 0
  if (share < 0.5) return 1
  if (share < 1.3) return 2
  return 3
}

/** Buying below this share of the usual price is a bargain; above the next, dear. */
const CHEAP_SHARE = 0.8
const DEAR_SHARE = 1.3

const STAMP =
  'rotate-[-6deg] rounded border-2 px-1.5 text-[0.65rem] font-bold tracking-widest uppercase'

const PriceStamp = ({ goodId, price }: { goodId: GoodId; price: number }) => {
  const share = price / GOODS[goodId].basePrice
  if (share <= CHEAP_SHARE)
    return <span className={`${STAMP} border-[#4f6b2a] ${GAIN_TEXT}`}>дешево</span>
  if (share >= DEAR_SHARE)
    return <span className={`${STAMP} border-[#8a3a1e] ${LOSS_TEXT}`}>дорого</span>
  return null
}

const PriceTag = ({ label, price }: { label: string; price: number }) => (
  <div className="flex flex-col items-center rounded border border-amber-900/25 bg-[#f4e9cc] px-2 py-1">
    <span className="text-[0.65rem] tracking-wide text-stone-500 uppercase">{label}</span>
    <span className="flex items-center gap-1 text-lg font-bold text-stone-900 tabular-nums">
      <Coin />
      {formatPrice(price)}
    </span>
  </div>
)

const STEP_BUTTON =
  'h-8 w-8 shrink-0 rounded border border-amber-900/40 bg-[#efe1bd] text-lg leading-none text-stone-800 hover:bg-[#f7ecd0] disabled:opacity-40'

/** One good on the market, as a merchant's card: picture, prices, stock, hold and the deal. */
export const GoodCard = ({ game, portId, goodId, onBuy, onSell }: GoodCardProps) => {
  const [quantityText, setQuantityText] = useState('10')
  const { market, player } = game
  const stock = market[portId][goodId]
  const lot = player.cargo[goodId]
  const good = GOODS[goodId]

  const terms = tradeTerms(game.crew)
  const unitBuyPrice = buyCost(goodId, stock, 1) * (1 - terms.buyDiscount)
  const unitSellPrice = sellRevenue(goodId, stock, 1) * (1 - terms.spread)
  const quantity = parseQuantity(quantityText)
  const buyLimit = maxBuyable(market, player, portId, goodId, terms)
  const sellLimit = maxSellable(player, goodId)
  const canBuy = quantity > 0 && quantity <= buyLimit
  const canSell = quantity > 0 && quantity <= sellLimit
  const margin = lot.quantity > 0 ? unitSellPrice / lot.averageCost - 1 : undefined
  const level = stockLevel(goodId, stock)

  const step = (by: number) => setQuantityText(String(Math.max(1, quantity + by)))

  return (
    <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4]/70 p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <GoodIcon goodId={goodId} className="h-14 w-14 shrink-0" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-lg font-bold text-stone-900">{good.name}</h3>
            <PriceStamp goodId={goodId} price={unitBuyPrice} />
          </div>
          <p
            className="flex items-center gap-1 text-xs text-stone-500"
            title={`Запас: ${formatAmount(Math.floor(stock))}`}
          >
            <Crates level={level} /> у порту {STOCK_WORDS[level]}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <PriceTag label="купити" price={unitBuyPrice} />
        <PriceTag label="продати" price={unitSellPrice} />
      </div>

      <p className="flex min-h-5 flex-wrap items-center gap-x-2 text-xs text-stone-600">
        {margin === undefined ? (
          <span className="text-stone-400 italic">У трюмі немає</span>
        ) : (
          <>
            <span className="flex items-center gap-1 font-semibold text-stone-800">
              <Barrel /> {formatAmount(lot.quantity)} у трюмі
            </span>
            <span>
              по {formatPrice(lot.averageCost)},{' '}
              <span className={`font-bold ${margin >= 0 ? GAIN_TEXT : LOSS_TEXT}`}>
                {margin >= 0 ? '▲' : '▼'} {formatPercent(margin)}
              </span>
            </span>
          </>
        )}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={quantity <= 1}
          className={STEP_BUTTON}
          aria-label="Менше"
        >
          −
        </button>
        <input
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={quantityText}
          onChange={(event) => setQuantityText(event.target.value)}
          aria-label={`Кількість: ${good.name}`}
          className={`h-8 w-full min-w-0 text-center! ${INK_INPUT}`}
        />
        <button type="button" onClick={() => step(1)} className={STEP_BUTTON} aria-label="Більше">
          +
        </button>
        <button
          type="button"
          onClick={() => setQuantityText(String(Math.max(buyLimit, sellLimit)))}
          disabled={buyLimit === 0 && sellLimit === 0}
          className="h-8 shrink-0 rounded px-1.5 text-xs whitespace-nowrap text-stone-600 hover:bg-amber-900/10 disabled:opacity-40"
          title={
            sellLimit > 0
              ? 'Увесь вантаж або найбільше, що можна купити'
              : 'Найбільше, що можна купити'
          }
        >
          макс
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onBuy(goodId, quantity)}
          disabled={!canBuy}
          aria-label={`Купити ${quantity} од.`}
          title="Купити"
          className={`py-1.5! ${BUY_BUTTON}`}
        >
          <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <HoldArrow direction="in" />
            {canBuy && (
              <span className="inline-flex items-center gap-1 text-sm opacity-90 tabular-nums">
                <Coin className="h-3.5 w-3.5" />
                {formatPrice(quoteBuy(market, portId, goodId, quantity, terms))}
              </span>
            )}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSell(goodId, quantity)}
          disabled={!canSell}
          aria-label={`Продати ${quantity} од.`}
          title="Продати"
          className={`py-1.5! ${SELL_BUTTON}`}
        >
          <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <HoldArrow direction="out" />
            {canSell && (
              <span className="inline-flex items-center gap-1 text-sm opacity-90 tabular-nums">
                <Coin className="h-3.5 w-3.5" />
                {formatPrice(quoteSell(market, portId, goodId, quantity, terms))}
              </span>
            )}
          </span>
        </button>
      </div>
    </article>
  )
}

/** A crate with an arrow going in (buying into the hold) or coming out (selling from it). */
const HoldArrow = ({ direction }: { direction: 'in' | 'out' }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 12 V20 H20 V12" />
      <path d="M4 12 H9 M15 12 H20" />
      {direction === 'in' ? (
        <path d="M12 2 V15 M8 11 L12 15 L16 11" />
      ) : (
        <path d="M12 16 V3 M8 7 L12 3 L16 7" />
      )}
    </g>
  </svg>
)
