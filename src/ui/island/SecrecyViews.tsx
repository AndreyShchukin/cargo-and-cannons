import {
  FULL_SECRECY,
  RUMOUR_GAIN,
  RUMOUR_PRICE,
  SECRECY_ZONES,
  type SecrecyZone,
} from '../../data/secrecy.ts'
import { isBuilt, type Island } from '../../engine/island.ts'
import {
  daysToRumour,
  monthOf,
  zoneOf,
  type Berth,
  type Lamp,
  type Secrecy,
} from '../../engine/secrecy.ts'
import type { GameState } from '../../state/game.ts'
import { merchantOffers, type Offer } from '../../state/secrecy.ts'
import { formatAmount, formatDays } from '../format.ts'
import { GoodIcon } from '../GoodIcon.tsx'
import { Figure } from '../people/Person.tsx'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT } from '../theme.ts'
import { LAMP_ART, VEIL_ART } from './islandArt.ts'
import { RESIDENT_LOOKS } from './islandLooks.ts'
import { Panel, Quote } from './IslandParts.tsx'
import { goodAmount, goodName, RESIDENTS } from './islandText.ts'
import { useIsGone } from './whoIsLeft.ts'
import { reasonText, signed, ZONE_NAME, ZONE_TEXT } from './secrecyText.ts'

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

/** An eye that must not see: the mark of the secret. */
const EyeMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 16" className={className} fill="none" stroke="#5a3a20" aria-hidden="true">
    <path d="M1 8Q12 -4 23 8Q12 20 1 8Z" strokeWidth="2" />
    <circle cx="12" cy="8" r="3" fill="#5a3a20" stroke="none" />
    <path d="M4 15L20 1" strokeWidth="2" />
  </svg>
)

type SecrecyChipProps = { secrecy: Secrecy; isOpen: boolean; onOpen: () => void }

/** How well the town is hidden, in its header; opens the whole story. */
export const SecrecyChip = ({ secrecy, isOpen, onOpen }: SecrecyChipProps) => (
  <li className="flex flex-1 sm:flex-none short:flex-none">
    <button
      type="button"
      onClick={onOpen}
      aria-pressed={isOpen}
      aria-label={`Таємниця: ${ZONE_NAME[zoneOf(secrecy)]}`}
      className={`${INK_BUTTON} flex min-h-11 w-full items-center justify-center gap-1.5 px-2! text-sm! whitespace-nowrap sm:px-3! sm:text-base! short:text-sm!`}
    >
      <EyeMark className="h-3.5 w-5 shrink-0" />
      <b>{ZONE_NAME[zoneOf(secrecy)]}</b>
    </button>
  </li>
)

/** The four levels in a row, the best hidden on the left, and a mark where the town is now. */
const SecrecyScale = ({ secrecy }: { secrecy: Secrecy }) => {
  const now: SecrecyZone = zoneOf(secrecy)
  const place = Math.min(97, Math.max(3, FULL_SECRECY - secrecy.level))
  return (
    <div
      role="meter"
      aria-label="Наскільки добре сховано острів"
      aria-valuemin={0}
      aria-valuemax={FULL_SECRECY}
      aria-valuenow={secrecy.level}
      aria-valuetext={`${secrecy.level}, ${ZONE_NAME[now]}`}
      className="relative pt-9 short:pt-8"
    >
      <span
        className="absolute top-0 -translate-x-1/2 rounded bg-[#5a3a20] px-2 py-0.5 font-bold text-amber-50 tabular-nums after:absolute after:top-full after:left-1/2 after:-ml-1.5 after:border-[6px] after:border-transparent after:border-t-[#5a3a20]"
        style={{ left: `${place}%` }}
      >
        {secrecy.level}
      </span>
      <ol className="grid grid-cols-4 gap-0.5 text-center text-xs sm:text-sm">
        {SECRECY_ZONES.map(({ id }) => (
          <li key={id} className={id === now ? 'font-bold text-stone-900' : 'text-stone-600'}>
            <span
              className={`mb-1 block h-4 border ${
                id === now ? 'border-[#4d5630] bg-[#6f7a45]' : 'border-[#b89a6a] bg-[#dcc99c]'
              } ${id === 'legend' ? 'rounded-l-full' : id === 'known' ? 'rounded-r-full' : ''}`}
            />
            {ZONE_NAME[id]}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** What can still be done about the false tale, from here where no foreign tavern is. */
const taleNote = (secrecy: Secrecy, day: number): string => {
  const days = daysToRumour(secrecy, day)
  return days > 0
    ? `Нову чутку можна пустити за ${formatDays(days)}.`
    : `У таверні будь-якого порту можна пустити фальшиву чутку: ${RUMOUR_PRICE} дукатів, +${RUMOUR_GAIN}.`
}

type SecrecyViewProps = {
  game: GameState
  island: Island
  secrecy: Secrecy
  onLighthouse: () => void
}

/** The secret: how far it has got out, and what gave it away. */
export const SecrecyView = ({ game, island, secrecy, onLighthouse }: SecrecyViewProps) => {
  const month = monthOf(secrecy)
  return (
    <Panel
      isWide
      title="Таємниця"
      picture={<img src={VEIL_ART} alt="" className="h-full w-full object-cover" />}
    >
      <SecrecyScale secrecy={secrecy} />
      <p className={TEXT}>{ZONE_TEXT[zoneOf(secrecy)]}</p>
      <section>
        <h3 className="font-semibold text-stone-900">За останній місяць</h3>
        {month.length === 0 ? (
          <p className={`${TEXT} text-stone-600`}>Нічого не змінилося.</p>
        ) : (
          <ul className={`divide-y divide-[#e0cfa6] ${TEXT}`}>
            {month.map((entry) => (
              <li
                key={reasonText(entry)}
                className="flex justify-between gap-3 py-1.5 short:py-0.5"
              >
                {reasonText(entry)}
                <b
                  className={`whitespace-nowrap tabular-nums ${entry.change > 0 ? GAIN_TEXT : LOSS_TEXT}`}
                >
                  {signed(entry.change)}
                </b>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className={`${TEXT} mt-auto text-stone-600 short:hidden`}>{taleNote(secrecy, game.day)}</p>
      {isBuilt(island, 'lighthouse') && (
        <button
          type="button"
          onClick={onLighthouse}
          className={`${INK_BUTTON} min-h-11 w-full whitespace-nowrap short:mt-auto`}
        >
          До маяка
        </button>
      )}
    </Panel>
  )
}

const LAMP_OPTIONS: readonly { lamp: Lamp; label: string; note: string; secret: string }[] = [
  {
    lamp: 'lit',
    label: 'Запалити маяк',
    note: 'Останні милі до острова йтимеш швидше.',
    secret: 'Таємниця потроху спадає.',
  },
  {
    lamp: 'dark',
    label: 'Лишити берег темним',
    note: 'У вежі сидітимуть дозорці.',
    secret: 'Таємниця потроху росте.',
  },
]

type LighthouseViewProps = {
  secrecy: Secrecy
  /** The city has vanished, and the lamp with it. */
  isOutForGood: boolean
  onDecide: (lamp: Lamp) => void
}

/** Yusuf wants the light, Ilse wants the dark; the captain decides, and may think again. */
export const LighthouseView = ({ secrecy, isOutForGood, onDecide }: LighthouseViewProps) => {
  const now = secrecy.lamp?.state
  const isIlseGone = useIsGone('ilse')
  return (
    <Panel
      isWide
      title={now === undefined ? 'Маяк збудовано' : now === 'lit' ? 'Маяк світить' : 'Темний берег'}
      picture={
        <div
          className="relative h-full w-full overflow-hidden bg-cover bg-[center_12%] sm:bg-center short:bg-center!"
          style={{ backgroundImage: `url("${LAMP_ART[now ?? 'dark']}")` }}
        >
          <Figure
            look={RESIDENT_LOOKS.yusuf}
            className="absolute top-8 -left-3 w-28 sm:top-auto sm:-bottom-10 sm:-left-4 sm:w-44 lg:w-52 short:top-auto! short:-bottom-10! short:-left-7! short:w-32!"
          />
          {!isIlseGone && (
            <Figure
              look={RESIDENT_LOOKS.ilse}
              className="absolute top-8 -right-3 w-28 sm:top-auto sm:-right-4 sm:-bottom-10 sm:w-44 lg:w-52 short:top-auto! short:-right-7! short:-bottom-10! short:w-32!"
            />
          )}
        </div>
      }
    >
      <Quote
        line={{
          text: isOutForGood
            ? 'Погасив сам. Свої дорогу знають, а чужим сюди більше не треба.'
            : now === 'lit'
              ? 'Учора я бачив світло з моря. Уперше за десять років не рахував миль.'
              : 'Мій брат загинув біля темного берега. Запали світло.',
          who: RESIDENTS.yusuf,
        }}
      />
      <Quote
        line={{
          text:
            now === 'dark'
              ? 'Темно, тихо, і нікого зайвого. Спатиму спокійно.'
              : 'Світло бачать усі. Не лише ті, кого ми чекаємо.',
          who: RESIDENTS.ilse,
        }}
      />
      {!isOutForGood && (
        <ul className="mt-auto grid gap-2 short:grid-cols-2">
          {LAMP_OPTIONS.map(({ lamp, label, note, secret }) => (
            <li key={lamp}>
              <button
                type="button"
                onClick={() => onDecide(lamp)}
                disabled={now === lamp}
                className={`${INK_BUTTON} flex h-full min-h-11 w-full flex-col items-start px-3.5! py-2! text-left disabled:opacity-100! ${
                  now === lamp ? 'border-[#5a3a20]! bg-[#e2cd9a]!' : ''
                }`}
              >
                <span className="text-base font-semibold sm:text-lg short:text-[15px]!">
                  {now === lamp ? (lamp === 'lit' ? 'Зараз світить' : 'Зараз темно') : label}
                </span>
                <span className="text-sm font-normal text-stone-600 short:text-xs!">
                  {secrecy.isOver ? note : `${note} ${secret}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-stone-600 short:hidden">
        {isOutForGood ? 'Маяк більше не світитиме.' : 'Рішення можна змінити будь-коли.'}
      </p>
    </Panel>
  )
}

type ForeignMerchantProps = { game: GameState; onBuy: (berth: Berth) => void }

/** While foreign merchants are in the harbour: the one rare thing each of them offers. */
export const ForeignMerchant = ({ game, onBuy }: ForeignMerchantProps) =>
  merchantOffers(game).map((offer) => (
    <OfferRow
      key={offer.berth}
      name="Чужий купець"
      offer={offer}
      onBuy={() => onBuy(offer.berth)}
    />
  ))

type OfferRowProps = { name: string; offer: Offer; onBuy: () => void }

/** One seller at the quay with one good, sold all at once. */
export const OfferRow = ({ name, offer, onBuy }: OfferRowProps) => {
  const { goodId, units, price, canBuy } = offer
  return (
    <section
      aria-label={name}
      className="flex flex-wrap items-center gap-2.5 rounded border border-[#8a6440] bg-[#ecdcb6] px-2.5 py-2"
    >
      <GoodIcon goodId={goodId} className="h-10 w-10 shrink-0" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-semibold text-stone-900">{name}</span>
        <span className="block text-sm whitespace-nowrap text-stone-700 tabular-nums">
          {units > 0 ? `${goodName(goodId)}: ${units}, по ${price}` : 'Усе продано'}
        </span>
      </span>
      {units > 0 && (
        <button
          type="button"
          onClick={onBuy}
          disabled={canBuy === 0}
          aria-label={`Купити ${goodAmount(goodId, canBuy)} за ${formatAmount(canBuy * price)}`}
          className={`${INK_BUTTON} min-h-11 whitespace-nowrap tabular-nums`}
        >
          {canBuy > 0 ? `Купити за ${formatAmount(canBuy * price)}` : 'Бракує місця чи грошей'}
        </button>
      )}
    </section>
  )
}
