import type { PortId } from '../data/ports.ts'
import {
  barrelCapacity,
  barrelPrice,
  FOOD_WARNING_DAYS,
  MEDICINE_PRICE,
  medicineCapacity,
  PATIENTS_PER_CHEST,
} from '../data/supplies.ts'
import {
  barrelsAboard,
  barrelsToFill,
  chestsToFill,
  foodDays,
  medicineOf,
} from '../engine/supplies.ts'
import { fillOrder, type GameState } from '../state/game.ts'
import { formatAmount, formatDays } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { BreadIcon, MedicineIcon } from './map/HudIcons.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

export type SuppliesActions = {
  buyProvisions: (barrels: number) => void
  buyMedicine: (chests: number) => void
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
const fillCost = (game: GameState, portId: PortId): number => {
  const { barrels, chests } = fillOrder(game, portId)
  return barrels * barrelPrice(portId) + chests * MEDICINE_PRICE
}

/** The one-tap restock button, used on the quay and in the yard. */
const FillButton = ({
  game,
  portId,
  supplies,
  className,
}: SuppliesProps & { className: string }) => {
  const missing =
    barrelsToFill(game.stores, game.ship.type) + chestsToFill(game.stores, game.ship.type)
  const cost = fillCost(game, portId)
  return (
    <button
      type="button"
      onClick={supplies.fill}
      disabled={missing === 0 || cost === 0}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${className}`}
    >
      {missing === 0 ? (
        'Комора повна'
      ) : (
        <span>
          Поповнити<span className="hidden sm:inline"> все</span>
        </span>
      )}
      {missing > 0 && cost > 0 && (
        <span className="inline-flex items-center gap-0.5 text-xs opacity-90">
          <Coin className="h-3.5 w-3.5" />
          {formatAmount(cost)}
        </span>
      )}
    </button>
  )
}

/** On the quay: how long the food lasts, the medicine, and one button to top both up. */
export const QuayStores = (props: SuppliesProps) => (
  <div className="flex items-center gap-2 rounded border border-amber-900/30 bg-[#fbf5e4] px-3 py-2 font-sans text-sm">
    <BreadIcon className="h-5 w-5 shrink-0" />
    <span className="min-w-0 truncate text-stone-700">
      <FoodDays game={props.game} />
    </span>
    <MedicineIcon className="h-5 w-5 shrink-0" />
    <span className="shrink-0 font-semibold text-stone-700 tabular-nums">
      {formatAmount(medicineOf(props.game.stores))}
      <span className="font-normal text-stone-500">
        /{formatAmount(medicineCapacity(props.game.ship.type))}
      </span>
    </span>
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
        десятий матрос. Без ліків половина хворих помирає, з ліками лише кожен десятий.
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
        {[1, 10].map((barrels) => (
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
      <FillButton {...props} className={`self-start ${SMALL_BUTTON}`} />
    </article>
  )
}
