import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { GOODS } from '../data/goods.ts'
import { LICENCE_BASE_PRICE, LICENCE_DAYS, LICENCE_PRICE_PER_POINT, SMUGGLER_CUT } from '../data/licences.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { licencePrice } from '../engine/licences.ts'
import { FRIENDLY_FROM } from '../engine/reputation.ts'
import { tradeRightHere, type GameState } from '../state/game.ts'
import { formatAmount, formatDays, formatDucats } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { standingChange, type MarketOrder } from './marketTrade.ts'
import { GAIN_TEXT, LOSS_TEXT } from './theme.ts'
import licenceArt from './tradeArt/licence.webp'
import smugglersArt from './tradeArt/smugglers.webp'

type PortProps = { game: GameState; portId: PortId; days?: number }
type OfferProps = PortProps & { onBuyLicence?: () => void }
const cut = Math.round(SMUGGLER_CUT * 100)

export const ContrabandMark = ({ quantity }: { quantity: number }) =>
  quantity > 0 ? (
    <span className={`block font-sans text-xs font-semibold ${LOSS_TEXT}`}>
      Контрабанда · {formatAmount(quantity)} од.
    </span>
  ) : null

/** Only the licence date is projected. A voyage can take longer than the estimate. */
const statusAt = ({ game, portId, days = 0 }: PortProps) => {
  const right = tradeRightHere(game, portId)
  const until = game.licenceUntil ?? 0
  const expires = right === 'licence' && game.day + days >= until
  const risk = right === 'smuggling' || expires
  const label = expires ? 'Спливе до прибуття' : {
    open: '', smuggling: 'Контрабанда', licence: 'Є ліцензія', friend: 'Друг Іспанії',
  }[right]
  return { right, until, expires, risk, label }
}

/** The hover card is read-only. The route panel below the map has the interactive badge. */
export const MapTradeNote = (props: PortProps) => {
  const { label, risk, expires } = statusAt(props)
  if (!label) return null
  return (
    <p className={`mt-1 font-sans text-xs font-semibold ${risk ? LOSS_TEXT : GAIN_TEXT}`}>
      {expires ? 'Ліцензія спливе до прибуття' : label}
    </p>
  )
}

export const TradeBadge = (props: OfferProps) => {
  const [open, setOpen] = useState(false)
  const { label, risk, expires } = statusAt(props)
  if (!label) return null
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${expires ? 'Ліцензія спливе до прибуття' : label}. Умови торгівлі`}
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-full border py-1 pr-2 pl-1 font-sans text-xs font-bold shadow-sm transition-colors sm:gap-2 sm:pr-3 sm:text-sm ${
          risk
            ? 'border-[#984723]/50 bg-[#fae6ca] text-[#833213] hover:bg-[#f4d2ac]'
            : 'border-[#546436]/50 bg-[#f4f0ce] text-[#465524] hover:bg-[#e8e6ba]'
        }`}
      >
        <span className="size-8 shrink-0 overflow-hidden rounded-full border border-amber-950/60">
          <img
            src={risk ? smugglersArt : licenceArt}
            alt=""
            className={`size-full object-cover ${risk
              ? 'origin-top scale-[2.25] object-[31%_center]'
              : 'origin-[center_80%] scale-[2.1]'}`}
          />
        </span>
        {label}
        <svg viewBox="0 0 12 18" className="h-3.5 w-2.5" aria-hidden="true">
          <path d="m3 3 6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
      </button>
      {open && <LicenceDialog {...props} onCancel={() => setOpen(false)} />}
    </>
  )
}

const primary = 'flex w-full min-h-11 items-center justify-center gap-2 rounded-md border border-[#182f39] bg-[#203e4a] px-3 py-2 font-semibold text-[#fff4d7] shadow-sm hover:bg-[#345864] disabled:opacity-50'
const secondary = 'flex w-full min-h-11 items-center justify-center gap-2 rounded-md border border-[#93632b]/55 bg-[#f5e6c3] px-3 py-2 font-semibold text-[#613c1f] hover:bg-[#eddaac]'

type WindowProps = {
  title: string
  art: string
  children: ReactNode
  onCancel: () => void
}

/** Use the browser's focus trap. Opening the window with Enter must never submit a deal. */
const TradeWindow = ({ title, art, children, onCancel }: WindowProps) => {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.querySelector('h2')?.focus({ preventScroll: true })
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      onKeyDown={event => {
        if (event.key !== 'Escape') return
        // Answered here for the phone's Back button, which no dialog hears by itself.
        event.stopPropagation()
        event.preventDefault()
        onCancel()
      }}
      onCancel={onCancel}
      onClick={event => { if (event.target === event.currentTarget) onCancel() }}
      className="fixed inset-0 m-auto max-h-[94dvh] w-[min(29rem,94vw)] max-w-none overflow-y-auto overscroll-contain rounded-xl border border-[#e2b76a] bg-[#fbf1d8] p-0 text-[#352314] shadow-2xl ring-2 ring-[#3f2a17] backdrop:bg-[#100e0c]/70 backdrop:backdrop-blur-[2px] short:w-[min(44rem,96vw)]!"
    >
      <div className="relative grid short:grid-cols-[36%_1fr]">
        <div className="relative aspect-[2.2] border-b-2 border-[#b88945] bg-[#183443] short:aspect-auto short:border-r-2 short:border-b-0">
          <img src={art} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <button
          type="button"
          aria-label="Скасувати"
          onClick={onCancel}
          className="absolute top-1 right-1 grid size-11 place-items-center rounded-full short:right-auto short:left-1"
        >
          <span className="grid size-8 place-items-center rounded-full border border-[#ebce92] bg-[#1d211e]/85 text-[#fff3d5] shadow hover:bg-black">
            <svg viewBox="0 0 20 20" className="size-4" fill="none" aria-hidden="true">
              <path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
        </button>
        <div className="flex min-w-0 flex-col gap-3 bg-linear-to-b from-[#fcf5e4] to-[#f3e3bf] px-4 pt-4 pb-5 text-center font-sans text-sm sm:gap-4 sm:px-6 sm:py-5 sm:text-[15px] short:gap-2! short:p-3! short:text-sm!">
          <h2 id={heading} tabIndex={-1} className="flex items-center justify-center gap-3 font-serif text-2xl leading-tight font-bold outline-none max-[350px]:text-[21px] sm:text-[28px] short:text-2xl!">
            <span aria-hidden="true" className="h-px flex-1 bg-linear-to-l from-[#b28645] to-transparent" />
            {title}
            <span aria-hidden="true" className="h-px flex-1 bg-linear-to-r from-[#b28645] to-transparent" />
          </h2>
          {children}
        </div>
      </div>
    </dialog>
  )
}

type LicenceProps = OfferProps & { onCancel: () => void; onBack?: () => void }

export const LicenceDialog = (props: LicenceProps) => {
  const { game, portId, onBuyLicence, onCancel, onBack } = props
  const { right, expires, until } = statusAt(props)
  if (right === 'open') return null
  const friend = right === 'friend'
  const renew = right === 'licence'
  const price = licencePrice(game.reputation)
  const adjustment = price - LICENCE_BASE_PRICE
  const goldAfter = game.player.gold - price
  // Warn before spending at least half the purse, without reserving any gold.
  const showBalance = goldAfter >= 0 && goldAfter <= price
  const title = friend ? 'Друг Іспанії' : 'Торгова ліцензія'
  return (
    <TradeWindow title={title} art={licenceArt} onCancel={onCancel}>
      <p className="text-balance">
        {friend ? 'Іспанська корона довіряє тобі. У її колоніях ти торгуєш вільно, без ліцензії.'
          : expires ? `Ліцензія спливає на ${until}-й день. За планом ти прибудеш у порт уже без дозволу.`
          : renew ? `До ${until - 1}-го дня включно ти можеш вільно торгувати в усіх колоніях іспанської корони.`
          : <>
              {until > 0 && <strong>Ліцензія спливла. </strong>}
              Торгуй без втрати репутації в усіх колоніях іспанської корони протягом{' '}
              <strong className="whitespace-nowrap">{formatDays(LICENCE_DAYS)}</strong>.
            </>}
      </p>
      {!friend && (
        <details className="rounded-md border-y border-[#b08b52]/40 text-left">
          <summary className="cursor-pointer py-3 text-center font-semibold text-[#71431e]">
            Умови торгівлі
          </summary>
          <div className="space-y-2 px-2 pb-3 text-sm">
            <p>
              {PORTS[portId].region === 'indian' && 'Португальська Індія під спільною з Іспанією короною. '}
              Кожен бал репутації з Іспанією знижує ціну на {formatDucats(LICENCE_PRICE_PER_POINT)}.
              {' '}Від +{FRIENDLY_FROM} можна торгувати без ліцензії.
            </p>
            <p>
              У контрабандистів купуєш із націнкою {cut}%. З продажу вони беруть ще {cut}% вартості.
              {' '}Репутація з Іспанією {standingChange(game.reputation).delta} за угоду.
            </p>
            <p>Варта може конфіскувати контрабанду в трюмі навіть після купівлі ліцензії.</p>
          </div>
        </details>
      )}
      {!friend && adjustment !== 0 && (onBuyLicence || !renew || expires) && (
        <p className={`text-sm font-semibold max-[350px]:text-xs ${adjustment > 0 ? LOSS_TEXT : GAIN_TEXT}`}>
          {adjustment > 0 ? 'Надбавка' : 'Знижка'} за репутацію · {formatDucats(Math.abs(adjustment))}
        </p>
      )}
      {onBuyLicence && !friend ? (
        <div className="space-y-2">
          {showBalance ? (
            <p className="text-sm text-balance">
              На вантаж і рейс залишиться <strong>{formatDucats(goldAfter)}</strong>.
            </p>
          ) : onBack && goldAfter >= 0 && (
            <p className="text-xs">Після оплати перевір нову ціну товару.</p>
          )}
          <button
            type="button"
            className={primary}
            disabled={goldAfter < 0}
            onClick={() => { onCancel(); onBuyLicence() }}
          >
            {renew ? `Ще на ${formatDays(LICENCE_DAYS)}` : 'Придбати ліцензію'}
            <span className="inline-flex items-center gap-1 border-l border-[#dfc090]/60 pl-2">
              <Coin /> <span aria-hidden="true">{formatAmount(price)}</span>
              <span className="sr-only">{formatDucats(price)}</span>
            </span>
          </button>
          {goldAfter < 0 && <p className={LOSS_TEXT}>Бракує {formatDucats(-goldAfter)}</p>}
          {onBack && <button type="button" className={secondary} onClick={onBack}>Назад до угоди</button>}
        </div>
      ) : (
        <>
          {!friend && (!renew || expires) && <p>У порту можна купити ліцензію за {formatDucats(price)}.</p>}
          <button type="button" className={primary} onClick={onCancel}>Зрозуміло</button>
        </>
      )}
    </TradeWindow>
  )
}

type ConfirmProps = {
  game: GameState
  portId: PortId
  order: MarketOrder
  onConfirm: () => void
  onCancel: () => void
  onBuyLicence: () => void
}

export const SmugglingDialog = ({ game, portId, order, onBuyLicence, onConfirm, onCancel }: ConfirmProps) => {
  const [offer, setOffer] = useState(false)
  if (offer) return (
    <LicenceDialog
      game={game}
      portId={portId}
      onBuyLicence={onBuyLicence}
      onCancel={onCancel}
      onBack={() => setOffer(false)}
    />
  )
  const { from, to } = standingChange(game.reputation)
  const buy = order.side === 'buy'
  const store = order.via === 'store'
  const action = buy ? (store ? 'Купівля на склад' : 'Купівля у трюм')
    : (store ? 'Продаж зі складу' : 'Продаж з трюму')
  return (
    <TradeWindow title="Таємна угода" art={smugglersArt} onCancel={onCancel}>
      <p className="text-balance">{buy
        ? 'Без ліцензії це контрабанда. Іспанська варта може відібрати товар у морі.'
        : 'Без ліцензії навіть продаж легального вантажу тут вважається контрабандою.'}</p>
      <div className="divide-y divide-[#bb965c]/40 rounded-md border border-[#bb965c]/50 bg-[#fff9ed]/65 px-3 font-medium">
        <div className="flex items-center gap-2 py-2 text-left">
          <GoodIcon goodId={order.goodId} className="size-8 shrink-0" />
          <span>
            <strong>{GOODS[order.goodId].name} × {formatAmount(order.quantity)}</strong>
            <span className="block text-xs text-[#735633]">{action}</span>
          </span>
          <strong className="ml-auto inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
            <Coin /><span aria-hidden="true">{formatAmount(order.total)}</span>
            <span className="sr-only">{formatDucats(order.total)}</span>
          </strong>
        </div>
        <div className="flex items-center gap-2 py-2 text-left text-sm">
          <svg viewBox="-12 -13 24 26" className="h-6 w-8 shrink-0" aria-hidden="true">
            <CoatOfArms stateId="spain" x={0} y={0} size={20} />
          </svg>
          Репутація з Іспанією
          <strong className={`ml-auto whitespace-nowrap tabular-nums ${LOSS_TEXT}`}>{from} → {to}</strong>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 short:grid-cols-2! short:max-[640px]:grid-cols-1!">
        <button type="button" className={primary} onClick={() => setOffer(true)}>
          Про ліцензію
        </button>
        <button type="button" className={secondary} onClick={onConfirm}>
          {buy ? 'Купити нелегально' : 'Продати нелегально'}
        </button>
      </div>
    </TradeWindow>
  )
}
