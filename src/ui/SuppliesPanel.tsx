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
} from '../data/supplies.ts'
import {
  barrelsAboard,
  barrelsToFill,
  chargesOf,
  chestsToFill,
  foodDays,
  medicineOf,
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

const SMALL_BUTTON = `inline-flex h-9 min-w-9 items-center justify-center gap-1 whitespace-nowrap ${INK_BUTTON}`

/** Days of food as words, brick red when the voyage ahead could run it out. */
const FoodDays = ({ game }: { game: GameState }) => {
  const days = foodDays(game.stores, game.crew)
  return (
    <span className={days <= FOOD_WARNING_DAYS ? `font-semibold ${LOSS_TEXT}` : 'font-semibold'}>
      {Number.isFinite(days) ? formatDays(days) : 'скільки завгодно'}
    </span>
  )
}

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
      value={foodDays(props.game.stores, props.game.crew)}
      isLow={foodDays(props.game.stores, props.game.crew) <= FOOD_WARNING_DAYS}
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

/** In the yard: the store room, barrel by barrel. */
export const SuppliesCard = (props: SuppliesProps) => {
  const { game, portId, supplies } = props
  const price = barrelPrice(portId)
  const missing = barrelsToFill(game.stores, game.ship.type)
  const canBuy = (barrels: number) => barrels <= missing && game.player.gold >= barrels * price
  return (
    <article className="flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 font-sans shadow-sm">
      <h3 className="font-serif text-lg font-semibold text-stone-900">Припаси</h3>
      <p className="text-sm text-stone-600">
        Комора окремо від трюму. Бочка провізії годує 10 людей один день, без їжі щодня гине кожен
        десятий матрос. Без ліків половина хворих помирає, з ліками лише кожен десятий. Без зарядів
        гармати мовчать.
      </p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <BreadIcon className="h-5 w-5" />
        <span className="w-20 shrink-0 text-stone-500">Провізія</span>
        <span className="font-semibold tabular-nums">
          {formatAmount(barrelsAboard(game.stores))}/{formatAmount(barrelCapacity(game.ship.type))}
        </span>
        <span className="text-stone-600">
          бочок, на <FoodDays game={game} />
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {[1, 10, 50].map((barrels) => (
          <button
            key={barrels}
            type="button"
            onClick={() => supplies.buyProvisions(barrels)}
            disabled={!canBuy(barrels)}
            className={SMALL_BUTTON}
          >
            +{barrels}
            <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
              <Coin className="h-3.5 w-3.5" />
              {formatAmount(barrels * price)}
            </span>
          </button>
        ))}
        <span className="text-xs text-stone-500">бочка тут {formatAmount(price)} дук.</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <MedicineIcon className="h-5 w-5" />
        <span className="w-20 shrink-0 text-stone-500">Ліки</span>
        <span className="font-semibold tabular-nums">
          {formatAmount(medicineOf(game.stores))}/{formatAmount(medicineCapacity(game.ship.type))}
        </span>
        <span className="text-stone-600">скринь</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => supplies.buyMedicine(1)}
          disabled={
            chestsToFill(game.stores, game.ship.type) === 0 || game.player.gold < MEDICINE_PRICE
          }
          className={SMALL_BUTTON}
        >
          +1
          <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
            <Coin className="h-3.5 w-3.5" />
            {formatAmount(MEDICINE_PRICE)}
          </span>
        </button>
        <span className="text-xs text-stone-500">скриня лікує {PATIENTS_PER_CHEST} хворих</span>
      </div>
      <ChargesRows {...props} />
      <FillButton {...props} className={`self-start ${SMALL_BUTTON}`} />
    </article>
  )
}

/** Charges of powder and shot: how many aboard, and buying them ten at a time. */
const ChargesRows = ({ game, supplies }: SuppliesProps) => {
  const { stores, ship, player } = game
  const aboard = chargesOf(stores, ship.cannons)
  const capacity = chargeCapacity(ship.type)
  const lot = Math.min(10, capacity - aboard)
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <CannonIcon className="h-5 w-5" />
        <span className="w-20 shrink-0 text-stone-500">Заряди</span>
        <span className="font-semibold tabular-nums">
          {formatAmount(aboard)}/{formatAmount(capacity)}
        </span>
        <span className="text-stone-600">
          {ship.cannons > 0
            ? `на ${formatAmount(Math.floor(aboard / ship.cannons))} залп.`
            : 'гармат немає'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => supplies.buyCharges(lot)}
          disabled={lot <= 0 || player.gold < lot * CHARGE_PRICE}
          className={SMALL_BUTTON}
        >
          +{formatAmount(Math.max(lot, 0))}
          <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
            <Coin className="h-3.5 w-3.5" />
            {formatAmount(Math.max(lot, 0) * CHARGE_PRICE)}
          </span>
        </button>
        <span className="text-xs text-stone-500">гармата витрачає заряд на залп</span>
      </div>
    </>
  )
}
