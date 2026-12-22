import { rationFactorOf } from '../engine/career.ts'
import type { ReactNode } from 'react'
import type { PortId } from '../data/ports.ts'
import {
  barrelCapacity,
  barrelPrice,
  CHARGE_PRICE,
  chargeCapacity,
  FOOD_WARNING_DAYS,
  LOW_CHARGES_VOLLEYS,
  MEDICINE_PRICE,
  medicineCapacity,
  PATIENTS_PER_CHEST,
  RATIONS_PER_BARREL,
} from '../data/supplies.ts'
import {
  barrelsAboard,
  barrelsToFill,
  chargesOf,
  chestsToFill,
  foodDays,
  medicineOf,
  rationsADay,
} from '../engine/supplies.ts'
import { fillCost, fillOrder, isStoreFull, type GameState } from '../state/game.ts'
import { formatAmount, formatDays } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { BreadIcon, CannonIcon, MedicineIcon } from './map/HudIcons.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

export type SuppliesActions = {
  buyProvisions: (barrels: number) => void
  buyMedicine: (chests: number) => void
  buyCharges: (charges: number) => void
  fill: () => void
}

type SuppliesProps = { game: GameState; portId: PortId; supplies: SuppliesActions }

/** The cost of filling the store room, or of as much as the purse allows. */
const costToFill = (game: GameState, portId: PortId): number =>
  fillCost(fillOrder(game, portId), portId)

/** The one-tap restock button, used on the quay and in the yard. */
const FillButton = ({
  game,
  portId,
  supplies,
  className,
}: SuppliesProps & { className: string }) => {
  const isFull = isStoreFull(game)
  const cost = costToFill(game, portId)
  return (
    <button
      type="button"
      onClick={supplies.fill}
      disabled={isFull || cost === 0}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${className}`}
    >
      {isFull ? (
        barrelsToFill(game.stores, game.ship.type) === 0 ? (
          'Комора повна'
        ) : (
          'Поповнено'
        )
      ) : (
        <span>
          Поповнити<span className="hidden sm:inline"> все</span>
        </span>
      )}
      {!isFull && cost > 0 && (
        <span className="inline-flex items-center gap-0.5 text-xs opacity-90">
          <Coin className="h-3.5 w-3.5" />
          {formatAmount(cost)}
        </span>
      )}
    </button>
  )
}

/** One number on the quay's stores line, brick red when it runs low. */
const QuayFigure = ({
  value,
  isLow,
  title,
  suffix = '',
}: {
  value: number
  isLow: boolean
  title: string
  suffix?: string
}) => (
  <span
    title={title}
    className={`shrink-0 font-semibold whitespace-nowrap tabular-nums ${isLow ? LOSS_TEXT : 'text-stone-700'}`}
  >
    {Number.isFinite(value) ? formatAmount(value) : '∞'}
    {suffix && <span className="font-normal">{suffix}</span>}
  </span>
)

/** On the quay: how long the food lasts, the medicine, and one button to top both up. */
export const QuayStores = (props: SuppliesProps) => (
  <div className="flex items-center gap-2 rounded border border-amber-900/30 bg-[#fbf5e4] px-3 py-2 font-sans text-sm">
    <BreadIcon className="h-5 w-5 shrink-0" />
    <QuayFigure
      value={foodDaysOf(props.game)}
      isLow={foodDaysOf(props.game) <= FOOD_WARNING_DAYS}
      title="Днів провізії"
      suffix=" дн."
    />
    <MedicineIcon className="h-5 w-5 shrink-0" />
    <QuayFigure
      value={medicineOf(props.game.stores)}
      isLow={medicineOf(props.game.stores) === 0}
      title="Скринь ліків"
    />
    {props.game.ship.cannons > 0 && (
      <>
        <CannonIcon className="h-5 w-5 shrink-0" />
        <QuayFigure
          value={chargesOf(props.game.stores, props.game.ship.cannons)}
          isLow={
            chargesOf(props.game.stores, props.game.ship.cannons) <
            props.game.ship.cannons * LOW_CHARGES_VOLLEYS
          }
          title="Зарядів до гармат"
        />
      </>
    )}
    <FillButton {...props} className={`ml-auto shrink-0 px-3! py-1.5! ${SEAL_BUTTON}`} />
  </div>
)

/** Days the food lasts, with what the cook and the captain's own thrift save. */
const foodDaysOf = (game: GameState): number =>
  foodDays(game.stores, game.crew, rationFactorOf(game.career))

/** Barrels that feed the whole crew for this many days, never past the store room. */
const barrelsForDays = (game: GameState, days: number): number =>
  Math.min(
    barrelsToFill(game.stores, game.ship.type),
    Math.max(1, Math.ceil((rationsADay(game.crew, rationFactorOf(game.career)) * days) / RATIONS_PER_BARREL)),
  )

/** Days of food a lot of barrels adds to the voyage. */
const LOT_DAYS = 10

/**
 * In the yard: the store room as three gauges, food, medicine and charges,
 * each with one button that adds a lot, and one button that fills it all.
 */
export const SuppliesCard = (props: SuppliesProps) => {
  const { game, portId, supplies } = props
  const { stores, ship, player } = game
  const price = barrelPrice(portId)
  const barrels = barrelsForDays(game, LOT_DAYS)
  const days = foodDaysOf(game)
  const medicine = medicineOf(stores)
  const charges = chargesOf(stores, ship.cannons)
  const chargeLot = Math.max(
    0,
    Math.min(Math.max(10, ship.cannons * 2), chargeCapacity(ship.type) - charges),
  )
  return (
    <article className="flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 font-sans shadow-sm">
      <header className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-lg font-semibold text-stone-900">Припаси</h3>
          <p className="truncate text-xs text-stone-500">Комора окремо від трюму</p>
        </div>
        <FillButton {...props} className={`h-11 shrink-0 ${SEAL_BUTTON}`} />
      </header>
      <StoreRow
        icon={<BreadIcon className="h-6 w-6" />}
        label="Провізія"
        value={
          <span className={days <= FOOD_WARNING_DAYS ? `font-semibold ${LOSS_TEXT}` : ''}>
            {Number.isFinite(days) ? `на ${formatDays(days)}` : 'без ліку'}
          </span>
        }
        share={barrelsAboard(stores) / Math.max(1, barrelCapacity(ship.type))}
        isLow={days <= FOOD_WARNING_DAYS}
        hint={`Бочка ${formatAmount(price)} дук. годує 10 людей день.`}
        buy={{
          label: `+${LOT_DAYS} дн.`,
          cost: barrels * price,
          aria: `Купити провізії на ${LOT_DAYS} днів`,
          disabled: barrels <= 0 || player.gold < barrels * price,
          onClick: () => supplies.buyProvisions(barrels),
        }}
      />
      <StoreRow
        icon={<MedicineIcon className="h-6 w-6" />}
        label="Ліки"
        value={`${formatAmount(medicine)} з ${formatAmount(medicineCapacity(ship.type))}`}
        share={medicine / Math.max(1, medicineCapacity(ship.type))}
        isLow={medicine === 0}
        hint={`Скриня лікує ${PATIENTS_PER_CHEST} хворих.`}
        buy={{
          label: '+1',
          cost: MEDICINE_PRICE,
          aria: 'Купити скриню ліків',
          disabled: chestsToFill(stores, ship.type) === 0 || player.gold < MEDICINE_PRICE,
          onClick: () => supplies.buyMedicine(1),
        }}
      />
      <StoreRow
        icon={<CannonIcon className="h-6 w-6" />}
        label="Заряди"
        value={
          ship.cannons > 0
            ? `на ${formatAmount(Math.floor(charges / ship.cannons))} залп.`
            : 'гармат немає'
        }
        share={charges / Math.max(1, chargeCapacity(ship.type))}
        isLow={ship.cannons > 0 && charges < ship.cannons * LOW_CHARGES_VOLLEYS}
        hint={`${formatAmount(charges)} з ${formatAmount(chargeCapacity(ship.type))}, гармата витрачає один на залп.`}
        buy={{
          label: `+${formatAmount(chargeLot)}`,
          cost: chargeLot * CHARGE_PRICE,
          aria: `Купити ${chargeLot} зарядів`,
          disabled: chargeLot <= 0 || player.gold < chargeLot * CHARGE_PRICE,
          onClick: () => supplies.buyCharges(chargeLot),
        }}
      />
    </article>
  )
}

type StoreBuy = {
  label: string
  cost: number
  aria: string
  disabled: boolean
  onClick: () => void
}

type StoreRowProps = {
  icon: ReactNode
  label: string
  value: ReactNode
  /** How full this part of the store room is, 0 to 1. */
  share: number
  isLow: boolean
  hint: string
  buy: StoreBuy
}

/** One kind of supply: name and how much, a gauge, a line of advice, and the button to add a lot. */
const StoreRow = ({ icon, label, value, share, isLow, hint, buy }: StoreRowProps) => (
  <div className="flex items-center gap-3 text-sm">
    {icon}
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-stone-800">{label}</span>
        <span className="truncate text-stone-700 tabular-nums">{value}</span>
      </div>
      <Gauge share={share} isLow={isLow} />
      <p className="text-xs leading-snug text-stone-500">{hint}</p>
    </div>
    <button
      type="button"
      onClick={buy.onClick}
      disabled={buy.disabled}
      aria-label={buy.aria}
      className={`inline-flex h-11 min-w-[5.5rem] shrink-0 flex-col items-center justify-center leading-tight whitespace-nowrap ${INK_BUTTON}`}
    >
      <span className="font-semibold">{buy.label}</span>
      {buy.cost > 0 && (
        <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
          <Coin className="h-3.5 w-3.5" />
          {formatAmount(buy.cost)}
        </span>
      )}
    </button>
  </div>
)

/** A thin bar: walnut when there is enough, brick red when it runs low. */
export const Gauge = ({ share, isLow }: { share: number; isLow: boolean }) => (
  <span className="block h-2 overflow-hidden rounded-full bg-stone-300/70">
    <span
      className={`block h-full rounded-full ${isLow ? 'bg-[#8a3a1e]' : 'bg-[#7a4a22]'}`}
      style={{ width: `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%` }}
    />
  </span>
)
