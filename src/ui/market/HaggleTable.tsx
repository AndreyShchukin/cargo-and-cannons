import { useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { GoodId } from '../../data/goods.ts'
import { PERISHABLES } from '../../data/perishables.ts'
import type { PortId } from '../../data/ports.ts'
import { PORTERAGE_SHARE } from '../../engine/depot.ts'
import { freeWarehouseSpace, warehouseCapacityIn, warehouseIn } from '../../engine/production.ts'
import { freeHoldSpace } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { playKnock } from '../../audio/tableSounds.ts'
import { formatAmount, formatDays, formatPercent, formatPrice, formatSignedDucats } from '../format.ts'
import { Barrel, Coin, StoreIcon } from '../GoodIcon.tsx'
import { ContrabandMark } from '../Licence.tsx'
import { standingChange, type MarketOrder, type TradeVia } from '../marketTrade.ts'
import { BUY_BUTTON, GAIN_TEXT, LOSS_TEXT, SELL_BUTTON } from '../theme.ts'
import type { Notice } from '../useGame.ts'
import { LotArt } from './LotArt.tsx'
import {
  clampDeal,
  lotsFrom,
  pileOf,
  STOCK_WORDS,
  takeBack,
  type Lot,
  type LotKind,
} from './marketRules.ts'
import { merchantLine, NEED_TEXT } from './merchantText.ts'
import { HoldRibs, Scales, StoreShelves } from './OwnArt.tsx'
import { Merchant } from './Stall.tsx'
import { stallViewOf } from './stallView.ts'
import { useLotDrag, type DraggedLot, type DropZone } from './useLotDrag.ts'

type HaggleTableProps = {
  game: GameState
  portId: PortId
  goodId: GoodId
  via: TradeVia
  /** The last thing that happened in port: after a deal, the merchant says it himself. */
  notice: Notice | undefined
  onVia: (via: TradeVia) => void
  onTrade: (order: MarketOrder) => void
}

/** Goods on their way after the handshake: to the captain when bought, to the merchant when sold. */
type Leaving = { id: number; deal: number }

/**
 * One stall from close by. Goods go from the stall to the table and from the hold to the table,
 * by a tap or by dragging; the button strikes the deal for all that lies there.
 */
export const HaggleTable = ({ game, portId, goodId, via, notice, onVia, onTrade }: HaggleTableProps) => {
  const view = stallViewOf(game, portId, goodId, via)
  const [wanted, setWanted] = useState(0)
  const deal = clampDeal(wanted, view.limits)
  const [leaving, setLeaving] = useState<Leaving | undefined>(undefined)
  // What was said before the last handshake: anything newer is the answer to it.
  const [noticeBefore, setNoticeBefore] = useState<{ notice: Notice | undefined }>()
  const answer = deal === 0 && noticeBefore && notice !== noticeBefore.notice ? notice?.text : undefined

  const lay = (change: number) => {
    playKnock()
    setWanted(clampDeal(deal + change, view.limits))
    setNoticeBefore(undefined)
  }
  const move = (lot: DraggedLot, to: DropZone) => {
    if (lot.from === 'table') {
      playKnock()
      setWanted(takeBack(deal, lot.size))
      return
    }
    if (to === lot.from) return
    lay(lot.from === 'stall' ? lot.size : -lot.size)
  }
  const { held, over, grab, isDragEnd } = useLotDrag(move)

  const shake = () => {
    if (deal === 0) return
    setNoticeBefore({ notice })
    onTrade({
      side: deal > 0 ? 'buy' : 'sell',
      via,
      goodId,
      quantity: Math.abs(deal),
      total: view.quote(deal),
    })
  }
  // The goods leave the table only when the deal went through: a refusal at the smuggling
  // question, or an error, leaves them lying there.
  const [seen, setSeen] = useState(view.lot.quantity)
  if (seen !== view.lot.quantity) {
    setSeen(view.lot.quantity)
    if (noticeBefore) {
      setLeaving({ id: (leaving?.id ?? 0) + 1, deal: view.lot.quantity - seen })
      setWanted(0)
    }
  }

  const lotProps = (from: DropZone, lot: Lot) => ({
    onPointerDown: (event: PointerEvent) => grab(event, { from, ...lot }),
    onClick: (event: MouseEvent) => {
      if (isDragEnd(event.detail)) return
      move({ from, ...lot }, from === 'table' ? 'stall' : 'table')
    },
  })
  const zone = (name: DropZone) => ({
    'data-zone': name,
    'data-over': held && over === name && held.from !== name ? '' : undefined,
  })
  const total = view.quote(deal)
  const sold = Math.max(0, -deal)
  const profit = sold > 0 ? total - sold * view.lot.averageCost : undefined
  const perish = PERISHABLES[goodId]
  const warehouse = warehouseIn(game.estate, portId)
  const isStore = via === 'store'
  const room = isStore && warehouse
    ? freeWarehouseSpace(warehouse, warehouseCapacityIn(game.estate, portId))
    : freeHoldSpace(game.player)

  return (
    <section className="haggle" aria-label={`Ятка: ${view.name}`}>
      <div className="haggle-stall" {...zone('stall')}>
        <div className="haggle-keeper">
          <Merchant stall={goodId} portId={portId} className="haggle-figure" />
          <p className="haggle-speech" aria-live="polite">
            «{answer ?? merchantLine(view, deal)}»
          </p>
        </div>
        <LotRow
          lots={lotsFrom(view.limits.buy - Math.max(deal, 0))}
          goodId={goodId}
          verb="Покласти на стіл"
          priceOf={(size) =>
            deal < 0 ? undefined : view.quote(deal + size) - view.quote(deal)
          }
          propsFor={(lot) => lotProps('stall', lot)}
          empty={
            view.level === 0
              ? 'Розпродано'
              : deal > 0
                ? 'Більше не взяти'
                : room === 0
                  ? isStore ? 'Склад повний' : 'Трюм повний'
                  : 'Не вистачає грошей'
          }
        />
        <p className="haggle-tag">
          <span>
            купити <Coin className="inline h-4 w-4" /> <b>{formatPrice(view.buyPrice)}</b>
          </span>
          <span className="haggle-tag-note">
            у порту {STOCK_WORDS[view.level]}
            {view.need && ` · ${NEED_TEXT[view.need]}`}
          </span>
        </p>
      </div>

      <div className="haggle-table" {...zone('table')}>
        <div className="haggle-top">
          <Scales tilt={Math.sign(deal)} />
          {deal === 0 && !leaving && (
            <p className="haggle-hint">Клади сюди: з ятки, щоб купити, або своє, щоб продати</p>
          )}
          {deal !== 0 && (
            <Pile deal={deal} goodId={goodId} propsFor={(lot) => lotProps('table', lot)} />
          )}
          {leaving && (
            <div
              key={leaving.id}
              aria-hidden="true"
              className={`haggle-leaving ${leaving.deal > 0 ? 'to-own' : 'to-stall'}`}
              onAnimationEnd={() => setLeaving(undefined)}
            >
              <Pile deal={leaving.deal} goodId={goodId} />
            </div>
          )}
        </div>
        <div className="haggle-deal">
          <div className="haggle-count">
            <button type="button" aria-label="На одну менше" disabled={deal === 0} onClick={() => setWanted(takeBack(deal, 1))}>
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              aria-label={`Кількість на столі: ${view.name}`}
              value={deal === 0 ? '' : Math.abs(deal)}
              placeholder="0"
              onChange={(event) => {
                const typed = Math.abs(Number(event.target.value)) || 0
                // With an empty table a typed number means buying, or selling when nothing can be bought.
                const isSale = deal < 0 || (deal === 0 && view.limits.buy === 0)
                setWanted(clampDeal(isSale ? -typed : typed, view.limits))
                setNoticeBefore(undefined)
              }}
            />
            <button
              type="button"
              aria-label="На одну більше"
              disabled={deal < 0 ? -deal >= view.limits.sell : deal >= view.limits.buy}
              onClick={() => lay(deal < 0 ? -1 : 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className={`haggle-shake ${deal < 0 ? SELL_BUTTON : BUY_BUTTON}`}
            disabled={deal === 0}
            onClick={shake}
          >
            {deal === 0 ? (
              'По руках'
            ) : (
              <>
                {deal > 0 ? 'Купити' : 'Продати'} {formatAmount(Math.abs(deal))}
                <Coin className="h-4 w-4" />
                <b className="tabular-nums">{formatAmount(total)}</b>
              </>
            )}
          </button>
        </div>
        <p className="haggle-note">
          {view.terms.smuggling && (
            <span className={`block ${LOSS_TEXT}`}>
              Контрабанда · репутація з Іспанією {standingChange(game.reputation).delta}
            </span>
          )}
          {profit !== undefined ? (
            <span className={profit >= 0 ? GAIN_TEXT : LOSS_TEXT}>
              {profit >= 0 ? 'Прибуток' : 'Збиток'} {formatSignedDucats(Math.round(profit))}
            </span>
          ) : isStore ? (
            `Носіям ${Math.round(PORTERAGE_SHARE * 100)}% від угоди`
          ) : perish ? (
            `Псується після ${formatDays(perish.freshDays)} у морі`
          ) : (
            `У гаманці ${formatAmount(game.player.gold)}`
          )}
        </p>
      </div>

      <div className={`haggle-own ${isStore ? 'is-store' : ''}`} {...zone('own')}>
        {isStore ? <StoreShelves /> : <HoldRibs />}
        <div className="haggle-own-head">
          {warehouse ? (
            <div role="radiogroup" aria-label="Куди везти товар" className="haggle-via">
              <ViaButton isOn={!isStore} onClick={() => onVia('hold')} icon={<Barrel className="h-4 w-4" />} label="Трюм" />
              <ViaButton isOn={isStore} onClick={() => onVia('store')} icon={<StoreIcon />} label="Склад" />
            </div>
          ) : (
            <span className="font-serif text-lg font-semibold">Твій трюм</span>
          )}
          <span className="tabular-nums">вільно {formatAmount(room)}</span>
        </div>
        <LotRow
          lots={lotsFrom(view.limits.sell - Math.max(-deal, 0))}
          goodId={goodId}
          verb="Покласти на стіл своє"
          priceOf={(size) =>
            deal > 0 ? undefined : view.quote(deal - size) - view.quote(deal)
          }
          propsFor={(lot) => lotProps('own', lot)}
          empty={deal < 0 ? 'Усе на столі' : isStore ? 'На складі такого немає' : 'У трюмі такого немає'}
        />
        <p className="haggle-tag">
          <span>
            продати <Coin className="inline h-4 w-4" /> <b>{formatPrice(view.sellPrice)}</b>
          </span>
          {view.margin !== undefined && (
            <span className="haggle-tag-note">
              {formatAmount(view.lot.quantity)} од. по {formatPrice(view.lot.averageCost)}{' '}
              <b className={view.margin >= 0 ? 'is-gain' : 'is-loss'}>
                {view.margin >= 0 ? '▲' : '▼'} {formatPercent(view.margin)}
              </b>
            </span>
          )}
        </p>
        {(view.lot.smuggled ?? 0) > 0 && (
          <div className="haggle-contraband">
            <ContrabandMark quantity={view.lot.smuggled ?? 0} />
          </div>
        )}
      </div>
      {held &&
        createPortal(
          <div className="haggle-held" style={{ left: held.x, top: held.y }}>
            <LotArt kind={held.kind} goodId={goodId} className={`lot-${held.kind}`} />
          </div>,
          document.body,
        )}
    </section>
  )
}

type LotHandlers = {
  onPointerDown: (event: PointerEvent) => void
  onClick: (event: MouseEvent) => void
}

const LOT_NAMES: Record<LotKind, (size: number) => string> = {
  piece: () => 'одну штуку',
  crate: () => 'ящик, десять штук',
  cart: () => 'віз, сто штук',
  all: (size: number) => `усе, ${formatAmount(size)} од.`,
}

type LotRowProps = {
  lots: readonly Lot[]
  goodId: GoodId
  verb: string
  /** What the lot adds to the sum; nothing when it only goes back where it came from. */
  priceOf: (size: number) => number | undefined
  propsFor: (lot: Lot) => LotHandlers
  empty: string
}

/** The lots standing on one side, each to be tapped or dragged. */
const LotRow = ({ lots, goodId, verb, priceOf, propsFor, empty }: LotRowProps) => (
  <div className="haggle-lots">
    {lots.length === 0 && <p className="haggle-empty">{empty}</p>}
    {lots.map((lot) => {
      const price = priceOf(lot.size)
      return (
        <button
          key={lot.kind}
          type="button"
          className={`haggle-lot is-${lot.kind}`}
          aria-label={`${verb}: ${LOT_NAMES[lot.kind](lot.size)}${price === undefined ? '' : `, ${formatAmount(price)} дукатів`}`}
          {...propsFor(lot)}
        >
          <LotArt kind={lot.kind} goodId={goodId} className={`lot-${lot.kind}`} />
          <span className="haggle-lot-tag">{lot.kind === 'all' ? `усе ${formatAmount(lot.size)}` : lot.size}</span>
        </button>
      )
    })}
  </div>
)

/** More of one kind than this lie as a number beside the last one. */
const MOST_SHOWN = { cart: 3, crate: 4, piece: 5 } as const

/** What lies on the table; a tap takes it back. */
const Pile = ({
  deal,
  goodId,
  propsFor,
}: {
  deal: number
  goodId: GoodId
  propsFor?: (lot: Lot) => LotHandlers
}) => (
  <div className="haggle-pile">
    {pileOf(deal).map(({ kind, size, count }) => {
      const shown = Math.min(count, MOST_SHOWN[kind])
      const lots = Array.from({ length: shown }, (_, index) => {
        const art = <LotArt kind={kind} goodId={goodId} className={`lot-${kind}`} />
        const style = { '--lie': index } as CSSProperties
        return propsFor ? (
          <button
            key={index}
            type="button"
            className="haggle-lying"
            style={style}
            title="Забрати зі столу"
            aria-label={`Забрати зі столу: ${LOT_NAMES[kind](size)}`}
            {...propsFor({ kind, size })}
          >
            {art}
          </button>
        ) : (
          <span key={index} className="haggle-lying" style={style}>
            {art}
          </span>
        )
      })
      return (
        <span key={kind} className={`haggle-heap is-${kind}`}>
          {lots}
          {count > shown && <b className="haggle-times">×{formatAmount(count)}</b>}
        </span>
      )
    })}
  </div>
)

const ViaButton = ({ isOn, onClick, icon, label }: { isOn: boolean; onClick: () => void; icon: ReactNode; label: string }) => (
  <button type="button" role="radio" aria-checked={isOn} onClick={onClick}>
    {icon}
    {label}
  </button>
)
