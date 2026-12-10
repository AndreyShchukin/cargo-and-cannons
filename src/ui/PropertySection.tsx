import { townSize } from '../engine/towns.ts'
import { GOODS } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import {
  HOUSE_PRICES,
  MANOR_PRICE,
  MANORS,
  MAX_HOUSES_PER_PORT,
  houseRent,
  manorYield,
} from '../data/realEstate.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { holdingIn } from '../engine/realEstate.ts'
import { FRIENDLY_FROM, isFriendly, isHostile } from '../engine/reputation.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDucats } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { INK_BUTTON, SEAL_BUTTON } from './theme.ts'

type PropertySectionProps = {
  game: GameState
  portId: PortId
  onBuyHouse: () => void
  onBuyManor: () => void
  onCollectRent: () => void
}

const CARD = 'rounded-md border border-amber-900/30 bg-[#fbf5e4]/70 p-3 shadow-sm'

/** A town house with a gable and a shuttered window, in walnut ink. */
const HouseIcon = () => (
  <svg viewBox="0 0 48 48" className="h-14 w-14 shrink-0 sm:h-20 sm:w-20" aria-hidden="true">
    <path d="M8 22 L24 8 L40 22 Z" fill="#8a5a2e" stroke="#3f2a16" strokeWidth="1.5" />
    <rect x="11" y="22" width="26" height="20" fill="#e9d3a4" stroke="#3f2a16" strokeWidth="1.5" />
    <rect x="21" y="30" width="7" height="12" fill="#5a3a1c" />
    <rect x="14" y="26" width="5" height="5" fill="#6b7d86" stroke="#3f2a16" strokeWidth="0.8" />
    <rect x="30" y="26" width="5" height="5" fill="#6b7d86" stroke="#3f2a16" strokeWidth="0.8" />
    <rect x="31" y="11" width="4" height="7" fill="#7a3a1e" />
  </svg>
)

/** Rented houses and land for sale in this town, and the rent waiting here. */
export const PropertySection = (props: PropertySectionProps) => {
  const { game, portId, onBuyHouse, onBuyManor, onCollectRent } = props
  const holding = holdingIn(game.estate, portId)
  const stateId = PORT_STATE[portId]
  const country = STATES[stateId].name
  const isTrusted = !isHostile(game.reputation, stateId)
  const isFriend = isFriendly(game.reputation, stateId)
  const housePrice = HOUSE_PRICES[portId]
  const rent = houseRent(portId, townSize(game.towns, portId))
  const manor = MANORS[portId]
  const hasWarehouse = game.estate.warehouses[portId] !== undefined
  const canAddHouse = holding.houses < MAX_HOUSES_PER_PORT

  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-serif text-xl font-bold text-stone-900">Нерухомість</h3>

      <article className={`${CARD} flex flex-col gap-3`}>
        <div className="flex items-start gap-3 sm:items-center sm:gap-4">
          <HouseIcon />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h4 className="font-serif text-lg font-bold text-stone-900">Дім під оренду</h4>
            <p className="text-sm text-stone-600">
              Кожен дім дає {formatDucats(rent)} на день. Окупиться приблизно за 200 днів. У тебе{' '}
              {holding.houses} з {MAX_HOUSES_PER_PORT}.
            </p>
            {!isTrusted && (
              <p className="text-sm text-[#7a3218]">Влада ({country}) тобі нічого не продасть.</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-900/20 pt-2">
          <p className="text-sm text-stone-700 tabular-nums">
            {holding.houses > 0
              ? `У міській касі чекає ${formatDucats(holding.till)}.`
              : 'Орендна плата чекатиме тебе в цьому місті.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {holding.houses > 0 && (
              <button
                type="button"
                onClick={onCollectRent}
                disabled={holding.till === 0}
                className={`${INK_BUTTON} whitespace-nowrap`}
              >
                Забрати плату
              </button>
            )}
            {canAddHouse && (
              <button
                type="button"
                onClick={onBuyHouse}
                disabled={!isTrusted || game.player.gold < housePrice}
                className={`${holding.houses > 0 ? INK_BUTTON : SEAL_BUTTON} flex items-center gap-2 whitespace-nowrap`}
              >
                Купити дім <Coin /> {formatAmount(housePrice)}
              </button>
            )}
          </div>
        </div>
      </article>

      <article className={`${CARD} flex flex-col gap-3`}>
        <div className="flex items-start gap-3 sm:items-center sm:gap-4">
          <GoodIcon goodId={manor.good} className="h-14 w-14 shrink-0 p-1 sm:h-20 sm:w-20" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h4 className="font-serif text-lg font-bold text-stone-900">
              {manor.name}
              {holding.hasManor && (
                <span className="ml-2 font-sans text-sm font-normal text-stone-500">твій</span>
              )}
            </h4>
            <p className="text-sm text-stone-600">
              {`Щодня кладе на твій склад тут ${formatAmount(manorYield(portId))} од. «${GOODS[manor.good].name}». Коли склад повний, врожай пропадає.`}
            </p>
            {!holding.hasManor && !isFriend && (
              <p className="text-sm text-stone-500">
                Землю продають лише другові країни ({country}): репутація від +{FRIENDLY_FROM}.
              </p>
            )}
            {!holding.hasManor && isFriend && !hasWarehouse && (
              <p className="text-sm text-stone-500">Спершу купи склад вище: врожай везуть туди.</p>
            )}
          </div>
        </div>
        {!holding.hasManor && (
          <div className="flex justify-end border-t border-amber-900/20 pt-2">
            <button
              type="button"
              onClick={onBuyManor}
              disabled={!isFriend || !hasWarehouse || game.player.gold < MANOR_PRICE}
              className={`${SEAL_BUTTON} flex items-center gap-2 whitespace-nowrap`}
            >
              Купити землю <Coin /> {formatAmount(MANOR_PRICE)}
            </button>
          </div>
        )}
      </article>
    </section>
  )
}
