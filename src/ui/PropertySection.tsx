import type { ReactNode } from 'react'
import { GOODS } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import {
  HOUSE_PRICES,
  MANOR_PRICE,
  MANORS,
  MAX_HOUSES_PER_PORT,
  manorYield,
} from '../data/realEstate.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { holdingIn, rentIn } from '../engine/realEstate.ts'
import { FRIENDLY_FROM, isFriendly, isHostile } from '../engine/reputation.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDucats } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { INK_BUTTON, SEAL_BUTTON } from './theme.ts'

const CARD = 'rounded-md border border-amber-900/30 bg-[#fbf5e4]/70 p-3 shadow-sm'

type HousesSectionProps = {
  game: GameState
  portId: PortId
  /** The houses as they look from the street. */
  picture: ReactNode
  onBuyHouse: () => void
  onCollectRent: () => void
}

/** Rented houses for sale in this town, and the rent waiting here. */
export const HousesSection = (props: HousesSectionProps) => {
  const { game, portId, picture, onBuyHouse, onCollectRent } = props
  const holding = holdingIn(game.estate, portId)
  const stateId = PORT_STATE[portId]
  const country = STATES[stateId].name
  const isTrusted = !isHostile(game.reputation, stateId)
  const housePrice = HOUSE_PRICES[portId]
  const rent = rentIn(game.estate, portId, game.towns)
  const canAddHouse = holding.houses < MAX_HOUSES_PER_PORT

  return (
    <article className={`${CARD} flex flex-col gap-3`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        {picture}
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
  )
}

type LandSectionProps = { game: GameState; portId: PortId; picture: ReactNode; onBuyManor: () => void }

/** The land near this town: whose it is, what it grows, and what it costs. */
export const LandSection = ({ game, portId, picture, onBuyManor }: LandSectionProps) => {
  const holding = holdingIn(game.estate, portId)
  const stateId = PORT_STATE[portId]
  const country = STATES[stateId].name
  const isFriend = isFriendly(game.reputation, stateId)
  const manor = MANORS[portId]
  const hasWarehouse = game.estate.warehouses[portId] !== undefined

  return (
    <article className={`${CARD} flex flex-col gap-3`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        {picture}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h4 className="font-serif text-lg font-bold text-stone-900">
            {manor.name}
            {holding.hasManor && (
              <span className="ml-2 font-sans text-sm font-normal text-stone-500">твій</span>
            )}
          </h4>
          <p className="flex items-center gap-2 text-sm text-stone-600">
            <GoodIcon goodId={manor.good} className="h-9 w-9 shrink-0" />
            {`Щодня кладе на твій склад тут ${formatAmount(manorYield(portId))} од. «${GOODS[manor.good].name}». Коли склад повний, врожай пропадає.`}
          </p>
          {!holding.hasManor && !isFriend && (
            <p className="text-sm text-stone-500">
              Землю продають лише другові країни ({country}): репутація від +{FRIENDLY_FROM}.
            </p>
          )}
          {!holding.hasManor && isFriend && !hasWarehouse && (
            <p className="text-sm text-stone-500">Спершу купи склад у цьому порту: врожай везуть туди.</p>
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
  )
}
