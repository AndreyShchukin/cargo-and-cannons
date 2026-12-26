import { convoysOf } from '../engine/convoys.ts'
import type { ConvoyActions } from './fleet/fleetActions.ts'
import { HarbourFleet } from './fleet/HarbourFleet.tsx'
import { repairFactorOf, upkeepFactorOf } from '../engine/career.ts'
import { OFFICER_ROLES, OFFICERS } from '../data/crew.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import {
  CANNON_BUYBACK_SHARE,
  CANNON_PRICE,
  SHIP_TYPES,
  SHIPYARD_TYPES,
  type ShipType,
  type ShipTypeId,
} from '../data/ships.ts'
import {
  buildDays,
  holdFor,
  dailyUpkeep,
  orderDeposit,
  repairCost,
  repairCostPerPoint,
  shipDeal,
  tradeInValue,
} from '../engine/shipyard.ts'
import { cargoLoad } from '../engine/trade.ts'
import { cannonPriceFor, commandBarHere, fleetLimitOf, type GameState } from '../state/game.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { titleFor } from '../engine/titles.ts'
import { formatAmount, formatDays } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { SupplyCounter } from './chandlery/SupplyCounter.tsx'
import { Gauge, type SuppliesActions } from './SuppliesPanel.tsx'
import {
  ActionButton,
  ShipCatalog,
  ShipPicture,
  type Action,
  type CatalogOffer,
} from './ShipCatalog.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'
import {
  CannonIcon,
  CaskIcon,
  CoinIcon,
  DividersIcon,
  HullIcon,
  SailorIcon,
} from './map/HudIcons.tsx'
import { useState, type ReactNode } from 'react'

type ShipyardPanelProps = {
  game: GameState
  portId: PortId
  onBuyShip: (type: ShipTypeId) => void
  onBuyConvoyShip: (type: ShipTypeId) => void
  onOrderShip: (type: ShipTypeId) => void
  onCollectShip: () => void
  onCollectShipForFleet: () => void
  onBuyCannons: (quantity: number) => void
  onSellCannons: (quantity: number) => void
  onRepair: () => void
  supplies: SuppliesActions
  convoyActions: ConvoyActions
}

const CARD = 'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'

/**
 * The yard: the chandler's counter, the player's ship with her repair and guns, any
 * ship on order, and a door to the ships this yard sells and builds.
 */
export const ShipyardPanel = (props: ShipyardPanelProps) => {
  const { game, portId } = props
  const [isCatalogOpen, setCatalogOpen] = useState(false)
  // A race is sailed in the ship it began in: the yard only mends her.
  if (game.regatta)
    return (
      <section className="flex flex-col gap-4 font-sans">
        <SupplyCounter game={game} portId={portId} supplies={props.supplies} />
        <OwnShip {...props} />
      </section>
    )
  return (
    <section className="flex flex-col gap-4 font-sans">
      <SupplyCounter game={game} portId={portId} supplies={props.supplies} />
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <OwnShip {...props} />
        <div className="flex flex-col gap-4">
          {game.order && <OrderCard {...props} />}
          <CatalogDoor game={game} portId={portId} onOpen={() => setCatalogOpen(true)} />
        </div>
      </div>
      <HarbourFleet game={game} portId={portId} actions={props.convoyActions} />
      {isCatalogOpen && (
        <ShipCatalog
          offers={catalogOffers(props)}
          portId={portId}
          game={game}
          onClose={() => setCatalogOpen(false)}
        />
      )}
    </section>
  )
}

/** One card in the catalogue for each kind of ship this yard has ready or builds. */
const catalogOffers = (props: ShipyardPanelProps): CatalogOffer[] => {
  const { game, portId } = props
  const stock = game.yards[portId].stock
  const built: readonly ShipTypeId[] = SHIPYARD_TYPES[portId]
  const kinds = [...new Set([...stock, ...built])]
  return kinds.map((type) => {
    const ready = stock.filter((t) => t === type).length
    const actions: Action[] = []
    if (ready > 0) {
      actions.push(buyAction(game, type, () => props.onBuyShip(type)))
      actions.push(convoyAction(game, type, () => props.onBuyConvoyShip(type)))
    }
    if (built.includes(type)) actions.push(orderAction(game, type, () => props.onOrderShip(type)))
    // No money opens a yard to a captain of too low a rank, or without the crown's patent.
    const bar = commandText(game, portId, type)
    return {
      type,
      ready,
      isBuilt: built.includes(type),
      // The reason shows once, under the first button; the others are simply shut.
      actions: bar
        ? actions.map((action, i) => ({ ...action, blocked: i === 0 ? bar : '' }))
        : actions,
    }
  })
}

/** The way into the catalogue: how many ships stand ready and how many kinds can be ordered. */
const CatalogDoor = ({
  game,
  portId,
  onOpen,
}: {
  game: GameState
  portId: PortId
  onOpen: () => void
}) => {
  const stock = game.yards[portId].stock
  const built = SHIPYARD_TYPES[portId]
  const shown: readonly ShipTypeId[] = stock.length > 0 ? stock : built
  if (shown.length === 0)
    return (
      <p className="rounded-md border border-amber-900/20 bg-[#fbf5e4]/60 p-3 text-sm text-stone-500 italic">
        Тут лише лагодять кораблі: своїх стапелів ця верф не має.
      </p>
    )
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex items-center gap-3 rounded-md border border-amber-900/40 bg-[#fbf5e4] p-3 text-left shadow-sm hover:bg-[#fffaf0]"
    >
      <span className="relative h-14 w-24 shrink-0">
        {shown.slice(0, 2).map((type, i) => (
          <ShipPicture
            key={`${type}-${i}`}
            type={type}
            className={`absolute h-12 w-16 ${i === 0 ? 'top-0 left-0' : 'right-0 bottom-0 opacity-80'}`}
          />
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-serif text-lg font-semibold text-stone-900">Кораблі верфі</span>
        <span className="truncate text-sm text-stone-600">
          {stock.length > 0 ? `Готових: ${stock.length}` : 'Готових немає'}
          {built.length > 0 && ` · на замовлення: ${built.length}`}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="shrink-0 font-serif text-2xl text-amber-900 transition-transform group-hover:translate-x-0.5"
      >
        ›
      </span>
    </button>
  )
}

/** Why the yard will not deal with this captain for this ship, in words; none when it will. */
const commandText = (game: GameState, portId: PortId, type: ShipTypeId): string | undefined => {
  const bar = commandBarHere(game, portId, type)
  if (bar === 'rank-too-low') {
    const title = titleFor(type)
    return `Потрібне звання «${title.name}» (рівень ${title.level})`
  }
  if (bar === 'no-patent')
    return `Потрібен патент корони: стань другом держави ${STATES[PORT_STATE[portId]].name}`
  return undefined
}

const buyAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const deal = shipDeal(game.ship, type)
  const blocked =
    cargoLoad(game.player) > holdFor(game.career, type)
      ? 'Твій вантаж не влізе в її трюм'
      : game.player.gold < deal.due
        ? 'Не вистачає грошей'
        : undefined
  return {
    label: 'Купити',
    ducats: Math.max(0, deal.due),
    ...(blocked && { blocked }),
    note: dealNote(deal.tradeIn, deal.cannonsSold, deal.cannonRefund),
    onClick,
  }
}

const convoyAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const price = SHIP_TYPES[type].price
  const blocked =
    convoysOf(game.convoys).length >= fleetLimitOf(game)
      ? `Більше ${fleetLimitOf(game)} конвоїв не втримати: ще один із наступним званням`
      : game.player.gold < price
        ? 'Не вистачає грошей'
        : undefined
  return {
    label: 'Для конвою',
    ducats: price,
    ...(blocked && { blocked }),
    note: 'Другий корабель: найми в таверні капітана, і він возитиме товари сам.',
    onClick,
  }
}

const orderAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const deposit = orderDeposit(type)
  const blocked = game.order
    ? 'Уже є замовлення: одне за раз'
    : game.player.gold < deposit
      ? 'Не вистачає на завдаток'
      : undefined
  return {
    label: 'Замовити',
    ducats: deposit,
    ...(blocked && { blocked }),
    note: `Завдаток 30%, будують ${formatDays(buildDays(type))}. Решту платиш, коли забираєш.`,
    onClick,
  }
}

const dealNote = (tradeIn: number, cannonsSold: number, refund: number): string =>
  `Старий корабель у залік: ${formatAmount(tradeIn)}.` +
  (cannonsSold > 0
    ? ` ${formatAmount(cannonsSold)} гармат не влізуть, верф викупить їх за ${formatAmount(refund)}.`
    : '')

/**
 * The player's ship as one card: who she is, her figures in one strip, then
 * the yard's work on her (hull and guns), each a row with its button at the end.
 */
const OwnShip = ({ game, onBuyCannons, onSellCannons, onRepair }: ShipyardPanelProps) => {
  const type: ShipType = SHIP_TYPES[game.ship.type]
  return (
    <article className="overflow-hidden rounded-md border border-amber-900/30 bg-[#fbf5e4] shadow-sm">
      <header className="flex items-center gap-3 px-3 pt-3">
        <ShipPicture type={type.id} className="h-12 w-16 shrink-0 sm:h-16 sm:w-24" />
        <div className="min-w-0 flex-1">
          <p className="text-xs tracking-wide text-stone-500 uppercase">
            Твій корабель · {type.name}
          </p>
          <h3 className="truncate font-serif text-xl font-bold text-stone-900 italic">
            «{game.captain.shipName}»
          </h3>
        </div>
      </header>
      <ShipFigures game={game} />
      <div className="flex flex-col gap-4 px-3 py-3">
        <HullRow game={game} onRepair={onRepair} />
        {!game.regatta && (
          <CannonRow game={game} onBuyCannons={onBuyCannons} onSellCannons={onSellCannons} />
        )}
      </div>
      <Officers game={game} />
    </article>
  )
}

/** Hold, speed, crew and upkeep: one ruled strip of figures across the card. */
const ShipFigures = ({ game }: { game: GameState }) => {
  const { ship, crew, player, career } = game
  const type = SHIP_TYPES[ship.type]
  const isShort = crew.sailors < type.crew.min
  return (
    <dl className="mt-3 grid grid-cols-4 divide-x divide-amber-900/15 border-y border-amber-900/15 bg-[#f4ead0]/70 text-center">
      <Figure icon={<CaskIcon className="h-4 w-4" />} label="трюм">
        {formatAmount(player.holdCapacity)}
      </Figure>
      <Figure icon={<DividersIcon className="h-4 w-4" />} label="миль/день">
        {formatAmount(game.shipSpeed)}
      </Figure>
      <Figure
        icon={<SailorIcon className="h-4 w-4" />}
        label={`з ${type.crew.min}–${type.crew.max}`}
      >
        <span className={isShort ? LOSS_TEXT : ''}>{crew.sailors}</span>
      </Figure>
      <Figure icon={<CoinIcon className="h-4 w-4" />} label="на день">
        {formatAmount(dailyUpkeep(ship.type, upkeepFactorOf(career)))}
      </Figure>
    </dl>
  )
}

const Figure = ({
  icon,
  label,
  children,
}: {
  icon: ReactNode
  label: string
  children: ReactNode
}) => (
  <div className="flex min-w-0 flex-col items-center px-1 py-2">
    <dd className="flex items-center gap-1 font-semibold text-stone-900 tabular-nums">
      {icon}
      {children}
    </dd>
    <dt className="truncate text-xs text-stone-500">{label}</dt>
  </div>
)

const ROW_BUTTON = `inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap ${INK_BUTTON}`

/** The hull as a gauge, and one clear button that mends all of it, or as much as the purse allows. */
const HullRow = ({ game, onRepair }: Pick<ShipyardPanelProps, 'game' | 'onRepair'>) => {
  const { ship, player } = game
  const max = SHIP_TYPES[ship.type].hull
  const missing = max - ship.hull
  const factor = repairFactorOf(game.career)
  const perPoint = repairCostPerPoint(ship.type, factor)
  const affordable = Math.min(missing, Math.floor(player.gold / perPoint))
  const cost = affordable === missing ? repairCost(ship, factor) : Math.ceil(affordable * perPoint)
  const share = ship.hull / max
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex items-center gap-3">
        <HullIcon className="h-6 w-6 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold text-stone-800">Корпус</span>
            <span
              className={`tabular-nums ${share < 1 / 3 ? `font-semibold ${LOSS_TEXT}` : 'text-stone-700'}`}
            >
              {formatAmount(ship.hull)} з {formatAmount(max)} · {Math.round(share * 100)}%
            </span>
          </div>
          <Gauge share={share} isLow={share < 1 / 3} />
        </div>
      </div>
      {missing <= 0 ? (
        <p className="text-stone-500 italic">Корпус цілий, лагодити нічого.</p>
      ) : (
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={onRepair}
            disabled={affordable <= 0}
            className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap ${SEAL_BUTTON}`}
          >
            {affordable === missing ? 'Полагодити повністю' : 'Полагодити скільки можна'}
            <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
              <Coin className="h-4 w-4" />
              {formatAmount(affordable > 0 ? cost : repairCost(ship, factor))}
            </span>
          </button>
          <p className={`text-xs ${affordable < missing ? LOSS_TEXT : 'text-stone-500'}`}>
            {affordable <= 0
              ? 'Не вистачає грошей навіть на латку.'
              : affordable < missing
                ? `Грошей вистачить на ${formatAmount(affordable)} з ${formatAmount(missing)} пробоїн.`
                : 'За день у порту корабель знову як новий.'}
          </p>
        </div>
      )}
    </div>
  )
}

type CannonRowProps = Pick<ShipyardPanelProps, 'game' | 'onBuyCannons' | 'onSellCannons'>

/** Cannons in and out of the gun ports, one at a time; they never take hold space. */
const CannonRow = ({ game, onBuyCannons, onSellCannons }: CannonRowProps) => {
  const { ship, player } = game
  const ports = SHIP_TYPES[ship.type].gunPorts
  const refund = Math.round(CANNON_PRICE * CANNON_BUYBACK_SHARE)
  const price = cannonPriceFor(game)
  return (
    <div className="flex items-center gap-3 text-sm">
      <CannonIcon className="h-6 w-6 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-semibold text-stone-800">Гармати</span>
          <span className="text-stone-700 tabular-nums">
            {ship.cannons} з {ports}
          </span>
        </div>
        <Gauge share={ship.cannons / Math.max(1, ports)} isLow={false} />
        <p className="text-xs text-stone-500">У гарматних портах, не в трюмі. Назад по {refund}.</p>
      </div>
      <button
        type="button"
        onClick={() => onSellCannons(1)}
        disabled={ship.cannons === 0}
        aria-label={`Продати гармату за ${refund}`}
        title={`Продати за ${refund}`}
        className={`${ROW_BUTTON} text-lg`}
      >
        −
      </button>
      <button
        type="button"
        onClick={() => onBuyCannons(1)}
        disabled={ship.cannons >= ports || player.gold < price}
        aria-label={`Купити гармату за ${price}`}
        className={`${ROW_BUTTON} flex-col gap-0! leading-tight`}
      >
        <span className="text-lg leading-none">+</span>
        <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
          <Coin className="h-3.5 w-3.5" />
          {price}
        </span>
      </button>
    </div>
  )
}

/** Officers aboard and what the yard would give for her, in small print at the foot. */
const Officers = ({ game }: { game: GameState }) => {
  const officers = OFFICER_ROLES.flatMap((role) => {
    const officer = game.crew[role]
    return officer ? [`${OFFICERS[role].title.toLowerCase()} ${officer.name}`] : []
  })
  return (
    <p className="border-t border-amber-900/15 px-3 py-2 text-xs text-stone-500">
      {officers.length > 0 && <>Помічники: {officers.join(', ')}. </>}В залік за нього верф дасть{' '}
      {formatAmount(tradeInValue(game.ship))} дукатів.
    </p>
  )
}

const OrderCard = ({ game, portId, onCollectShip, onCollectShipForFleet }: ShipyardPanelProps) => {
  const { order } = game
  if (!order) return null
  const spec = SHIP_TYPES[order.type]
  const daysLeft = order.readyDay - game.day
  const isHere = order.portId === portId
  const deal = shipDeal(game.ship, order.type, order.paid)
  const blocked =
    daysLeft > 0
      ? undefined
      : cargoLoad(game.player) > holdFor(game.career, order.type)
        ? 'Твій вантаж не влізе в її трюм'
        : game.player.gold < deal.due
          ? 'Не вистачає грошей на решту'
          : undefined
  return (
    <article className={`${CARD} border-amber-900/50`}>
      <div className="flex items-start gap-3 sm:items-center">
        <ShipPicture type={order.type} className="h-16 w-20 shrink-0 sm:h-20 sm:w-28" />
        <div className="min-w-0 flex-1">
          <p className="text-xs tracking-wide text-stone-500 uppercase">Твоє замовлення</p>
          <h3 className="font-serif text-lg font-bold text-stone-900">
            {spec.name}, верф {PORTS[order.portId].name}
          </h3>
          <p className="text-sm text-stone-700">
            {daysLeft > 0
              ? `Буде готова через ${formatDays(daysLeft)}, на день ${order.readyDay}.`
              : 'Готова й чекає на тебе.'}{' '}
            Сплачено {formatAmount(order.paid)} з {formatAmount(spec.price)}.
          </p>
        </div>
      </div>
      {isHere && daysLeft <= 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ActionButton
            action={{
              label: 'Забрати',
              ducats: Math.max(0, deal.due),
              ...(blocked && { blocked }),
              note: dealNote(deal.tradeIn, deal.cannonsSold, deal.cannonRefund),
              onClick: onCollectShip,
            }}
          />
          <ActionButton isSecondary action={fleetAction(game, onCollectShipForFleet)} />
        </div>
      )}
      {!isHere && <p className="text-xs text-stone-500">Забрати можна лише там, де будують.</p>}
    </article>
  )
}

/** Sending the ordered ship to the fleet: the rest of her price, no trade-in, a captain hired later. */
const fleetAction = (game: GameState, onClick: () => void): Action => {
  const { order } = game
  const due = order ? Math.max(0, SHIP_TYPES[order.type].price - order.paid) : 0
  const blocked =
    convoysOf(game.convoys).length >= fleetLimitOf(game)
      ? `У флоті вже ${fleetLimitOf(game)}, більше не втримати: ще один із наступним званням`
      : game.player.gold < due
        ? 'Не вистачає грошей на решту'
        : undefined
  return {
    label: 'У флот',
    ducats: due,
    ...(blocked && { blocked }),
    note: 'Свій корабель лишаєш. Нова чекатиме в гавані: найми їй капітана в таверні.',
    onClick,
  }
}
