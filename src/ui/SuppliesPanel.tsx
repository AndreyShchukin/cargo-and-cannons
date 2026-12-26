import { foodDaysOf } from './foodDays.ts'
import type { PortId } from '../data/ports.ts'
import { FOOD_WARNING_DAYS, LOW_CHARGES_VOLLEYS } from '../data/supplies.ts'
import { chargesOf, medicineOf } from '../engine/supplies.ts'
import { fillCost, fillOrder, isStoreFull, type GameState } from '../state/game.ts'
import { formatAmount } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { BreadIcon, CannonIcon, MedicineIcon } from './map/HudIcons.tsx'
import { LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

export type SuppliesActions = {
  buyProvisions: (barrels: number) => void
  buyMedicine: (chests: number) => void
  buyCharges: (charges: number) => void
  fill: () => void
}

export type SuppliesProps = { game: GameState; portId: PortId; supplies: SuppliesActions }

/** The cost of filling the store room, or of as much as the purse allows. */
const costToFill = (game: GameState, portId: PortId): number =>
  fillCost(fillOrder(game, portId), portId)

/** The one-tap restock button, used on the quay and at the chandler's counter. */
export const FillButton = ({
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
        'Поповнено'
      ) : (
        <span>
          Поповнити<span className="hidden sm:inline short:hidden"> все</span>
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
  <div className="flex items-center gap-2 rounded border border-amber-900/30 bg-[#fbf5e4] px-3 py-2 font-sans text-sm short:flex-wrap short:gap-1.5 short:px-2">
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
    <FillButton {...props} className={`ml-auto shrink-0 px-3! py-1.5! short:w-full ${SEAL_BUTTON}`} />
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
