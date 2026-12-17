import { useEffect, useRef } from 'react'
import { GOODS } from '../data/goods.ts'
import { LICENCE_DAYS, LICENCE_PRICE, SMUGGLER_CUT } from '../data/licences.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { FRIENDLY_FROM } from '../engine/reputation.ts'
import { tradeRightHere, type GameState } from '../state/game.ts'
import { formatAmount, formatDays, formatDucats } from './format.ts'
import { standingChange, type MarketOrder } from './marketTrade.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

type PortProps = { game: GameState; portId: PortId }
type BuyProps = { onBuyLicence: () => void }
const cut = Math.round(SMUGGLER_CUT * 100)

export const ContrabandMark = ({ quantity }: { quantity: number }) =>
  quantity > 0 ? (
    <span className={`block font-sans text-xs font-semibold ${LOSS_TEXT}`}>
      Контрабанда · {formatAmount(quantity)} од.
    </span>
  ) : null

/** Keep the current terms visible when the player scrolls past the licence offer. */
export const TradeBadge = ({ game, portId }: PortProps) => {
  const right = tradeRightHere(game, portId)
  if (right === 'open') return null
  const label = { smuggling: 'Контрабанда', licence: 'Є ліцензія', friend: 'Друг Іспанії' }
  return (
    <span className={`shrink-0 rounded border px-2 py-1 font-sans text-xs font-bold ${
      right === 'smuggling' ? 'border-[#8a3a1e]/50 bg-[#fae8ce] text-[#8a3a1e]' : `border-amber-900/30 ${GAIN_TEXT}`
    }`}>
      {label[right]}
    </span>
  )
}

/** Public restrictions are available even when the captain has no market sighting. */
export const MapTradeNote = ({ game, portId, days }: PortProps & { days: number }) => {
  const right = tradeRightHere(game, portId)
  if (right === 'open') return null
  const until = game.licenceUntil ?? 0
  const expires = right === 'licence' && game.day + days >= until
  const risk = right === 'smuggling' || expires
  return (
    <p className={`mt-1 max-w-xs font-sans text-xs leading-snug ${risk ? LOSS_TEXT : GAIN_TEXT}`}>
      {right === 'friend' && 'Друг Іспанії · вільна торгівля без ліцензії.'}
      {right === 'licence' && (expires
        ? `Ліцензія спливає на ${until}-й день. За планом на момент прибуття знадобиться нова.`
        : `Ліцензія чинна до ${until - 1}-го дня включно.`)}
      {right === 'smuggling' &&
        `Ліцензія за ${formatDucats(LICENCE_PRICE)} або репутація з Іспанією від +${FRIENDLY_FROM}. Інакше — контрабанда (${standingChange(game.reputation).delta} за угоду).`}
    </p>
  )
}

const LicenceButton = ({ gold, renew, onBuyLicence }: BuyProps & { gold: number; renew: boolean }) => (
  <div className="flex flex-col gap-1 text-center">
    <button
      type="button"
      disabled={gold < LICENCE_PRICE}
      onClick={onBuyLicence}
      className={`min-h-11 ${SEAL_BUTTON}`}
    >
      {renew ? 'Продовжити ліцензію' : 'Придбати ліцензію'} · {formatAmount(LICENCE_PRICE)}
    </button>
    {gold < LICENCE_PRICE && (
      <span className={`text-xs ${LOSS_TEXT}`}>Бракує {formatDucats(LICENCE_PRICE - gold)}</span>
    )}
  </div>
)

export const LicenceNote = ({ game, portId, onBuyLicence }: PortProps & BuyProps) => {
  const right = tradeRightHere(game, portId)
  if (right === 'open') return null
  const until = game.licenceUntil ?? 0
  const risk = right === 'smuggling'
  const { delta } = standingChange(game.reputation)
  const crown = PORTS[portId].region === 'indian'
    ? 'Португальська Індія під спільною з Іспанією короною.'
    : `${PORTS[portId].name} під владою іспанської корони.`
  return (
    <section
      className={`flex flex-wrap items-center gap-3 rounded-md border px-3 py-2.5 font-sans text-sm ${
        risk ? 'border-[#8a3a1e]/50 bg-[#fae8ce]' : 'border-amber-900/30 bg-[#fbf3dd]'
      }`}
    >
      <div className="min-w-0 flex-1 basis-72 space-y-1">
        {risk ? (
          <>
            <h3 className={`font-serif text-lg font-bold ${LOSS_TEXT}`}>
              Нелегальна торгівля{until > 0 && ' · ліцензія спливла'}
            </h3>
            <p>
              {crown} Для законної торгівлі потрібна
              ліцензія або репутація з Іспанією від +{FRIENDLY_FROM}.
            </p>
            <p className={`font-semibold ${LOSS_TEXT}`}>
              Купівля з націнкою {cut}%. З продажу утримують ще {cut}% вартості товару.
              {' '}Репутація {delta} за угоду.
            </p>
            <p>Іспанська варта може конфіскувати куплений товар у морі.</p>
          </>
        ) : (
          <p className={`font-semibold ${GAIN_TEXT}`}>
            {right === 'friend'
              ? 'Ти друг Іспанії. Тут можна торгувати без ліцензії.'
              : `Легальна торгівля · ліцензія чинна до ${until - 1}-го дня включно.`}
          </p>
        )}
      </div>
      {right !== 'friend' && (
        <div className="flex flex-col gap-1.5">
          <LicenceButton gold={game.player.gold} renew={!risk} onBuyLicence={onBuyLicence} />
          <p className="text-xs text-stone-700">
            {risk ? 'На ' : 'Ще на '}{formatDays(LICENCE_DAYS)} в усіх колоніях корони
          </p>
        </div>
      )}
    </section>
  )
}

type ConfirmProps = BuyProps & {
  game: GameState
  order: MarketOrder
  onConfirm: () => void
  onCancel: () => void
}

/** The native modal keeps focus inside and makes the rest of the market inert. */
export const SmugglingDialog = ({ game, order, onBuyLicence, onConfirm, onCancel }: ConfirmProps) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // Enter on the trade button must not also buy the licence.
    dialog?.querySelector('h2')?.focus()
    return () => dialog?.close()
  }, [])
  const { from, to } = standingChange(game.reputation)
  const buy = order.side === 'buy'
  const store = order.via === 'store'
  const action = buy ? (store ? 'Купівля на склад' : 'Купівля у трюм')
    : (store ? 'Продаж зі складу' : 'Продаж з трюму')
  return (
    <dialog
      ref={ref}
      aria-labelledby="smuggling-title"
      aria-describedby="smuggling-details"
      onKeyDown={(event) => { if (event.key === 'Escape') event.stopPropagation() }}
      onCancel={onCancel}
      onClick={(event) => { if (event.target === event.currentTarget) onCancel() }}
      className="fixed inset-0 m-auto max-h-[94dvh] w-[min(26rem,94vw)] overflow-y-auto rounded-md border-4 border-double border-amber-900/70 bg-[#f4e9cc] p-0 text-stone-900 shadow-2xl backdrop:bg-stone-950/65"
    >
      <div className="flex flex-col gap-3 p-4 font-sans text-sm short:gap-2 short:p-3">
        <h2 id="smuggling-title" tabIndex={-1} className="font-serif text-xl font-bold">
          Торгувати через контрабандистів?
        </h2>
        <div id="smuggling-details" className="space-y-2">
          <p className="rounded border border-amber-900/30 bg-[#fbf3dd] px-3 py-2 font-semibold">
            {action} · {GOODS[order.goodId].name} × {formatAmount(order.quantity)} ·{' '}
            <span className="whitespace-nowrap">{formatDucats(order.total)}</span>
          </p>
          <p className={`font-semibold ${LOSS_TEXT}`}>Репутація з Іспанією {from} → {to}</p>
          <p>{buy
            ? 'Якщо везти цей товар у трюмі, іспанська варта може його конфіскувати.'
            : 'Без дозволу навіть продаж легального вантажу тут вважається контрабандою.'}</p>
          <p>
            Ліцензія діє {formatDays(LICENCE_DAYS)} в усіх колоніях корони. Після її купівлі
            перевір нову ціну й підтвердь угоду окремо.
          </p>
        </div>
        <LicenceButton gold={game.player.gold} renew={false} onBuyLicence={onBuyLicence} />
        <button type="button" onClick={onConfirm} className={`min-h-11 ${INK_BUTTON} ${LOSS_TEXT}`}>
          Торгувати нелегально
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 underline">Скасувати</button>
      </div>
    </dialog>
  )
}
