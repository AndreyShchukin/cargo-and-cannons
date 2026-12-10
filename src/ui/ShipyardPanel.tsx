import { MAX_CONVOYS } from '../data/convoys.ts'
import { convoysOf } from '../engine/convoys.ts'
import { upkeepFactorOf } from '../engine/career.ts'
import { OFFICER_ROLES, OFFICERS } from '../data/crew.ts'
import { PORT_IDS, PORTS, type PortId } from '../data/ports.ts'
import {
  CANNON_BUYBACK_SHARE,
  CANNON_PRICE,
  ROLE_NAME,
  SHIP_TYPES,
  SHIPYARD_TYPES,
  type ShipType,
  type ShipTypeId,
} from '../data/ships.ts'
import {
  buildDays,
  dailyUpkeep,
  orderDeposit,
  repairCost,
  repairCostPerPoint,
  shipDeal,
  tradeInValue,
} from '../engine/shipyard.ts'
import { cargoLoad } from '../engine/trade.ts'
import { cannonPriceFor, type GameState } from '../state/game.ts'
import { formatAmount, formatDays } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { SuppliesCard, type SuppliesActions } from './SuppliesPanel.tsx'
import { ShipFigure } from './ships/shipFigure.tsx'
import { PLAYER_LOOK } from './ships/shipLooks.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

type ShipyardPanelProps = {
  game: GameState
  portId: PortId
  onBuyShip: (type: ShipTypeId) => void
  onBuyConvoyShip: (type: ShipTypeId) => void
  onOrderShip: (type: ShipTypeId) => void
  onCollectShip: () => void
  onBuyCannons: (quantity: number) => void
  onSellCannons: (quantity: number) => void
  onRepair: () => void
  supplies: SuppliesActions
}

const CARD = 'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'
const SECTION_TITLE = 'font-serif text-lg font-semibold text-stone-900'

/** The yard: the player's ship, ships ready for sale, and ships the yard builds to order. */
export const ShipyardPanel = (props: ShipyardPanelProps) => {
  const { game, portId } = props
  const stock = game.yards[portId].stock
  const types: readonly ShipTypeId[] = SHIPYARD_TYPES[portId]
  return (
    <section className="flex flex-col gap-4 font-sans">
      <p className="font-serif text-stone-700 italic">
        Пахне свіжою смолою й дубовою стружкою, на стапелях стукають сокири. Кораблі тут продають
        голими: гармати купуються окремо й стають у гарматні порти, трюм лишається для товарів.
      </p>
      <OwnShip {...props} />
      <SuppliesCard game={game} portId={portId} supplies={props.supplies} />
      {game.order && <OrderCard {...props} />}
      <div className="flex flex-col gap-2">
        <h3 className={SECTION_TITLE}>Готові до продажу</h3>
        {stock.length === 0 ? (
          <p className="text-stone-500 italic">
            Усе розкупили. Нові кораблі зійдуть зі стапелів за кілька тижнів.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {stock.map((type, i) => (
              <ShipOffer
                key={`${type}-${i}`}
                game={game}
                type={type}
                action={buyAction(game, type, () => props.onBuyShip(type))}
                second={convoyAction(game, type, () => props.onBuyConvoyShip(type))}
              />
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className={SECTION_TITLE}>Під замовлення</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {types.map((type) => (
            <ShipOffer
              key={type}
              game={game}
              type={type}
              action={orderAction(game, type, () => props.onOrderShip(type))}
            />
          ))}
        </div>
      </div>
      <OtherYards portId={portId} />
    </section>
  )
}

type Action = {
  label: string
  /** Ducats on the button; none for actions that cost nothing. */
  ducats?: number
  /** Why the action cannot be taken; the button is then disabled and this shows under it. */
  blocked?: string
  note?: string
  onClick: () => void
}

const buyAction = (game: GameState, type: ShipTypeId, onClick: () => void): Action => {
  const deal = shipDeal(game.ship, type)
  const blocked =
    cargoLoad(game.player) > SHIP_TYPES[type].hold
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
    convoysOf(game.convoys).length >= MAX_CONVOYS
      ? `Більше ${MAX_CONVOYS} конвоїв не втримати`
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

/** A ship drawn in a small framed vignette of sea. */
const ShipPicture = ({ type, className }: { type: ShipTypeId; className: string }) => (
  <svg viewBox="-27 -34 54 40" className={className} aria-hidden="true">
    <rect x="-27" y="0" width="54" height="6" fill="#bfc3ab" />
    <path d="M-27 0 H27" stroke="#5a3c20" strokeWidth="0.4" opacity="0.6" />
    <ShipFigure type={type} look={PLAYER_LOOK} />
  </svg>
)

const OwnShip = ({ game, onBuyCannons, onSellCannons, onRepair }: ShipyardPanelProps) => {
  const type: ShipType = SHIP_TYPES[game.ship.type]
  return (
    <article className={`${CARD} flex-row items-start sm:items-center`}>
      <ShipPicture type={type.id} className="h-16 w-20 shrink-0 sm:h-24 sm:w-32" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="text-xs tracking-wide text-stone-500 uppercase">
            Твій корабель · {type.name}
          </p>
          <h3 className="font-serif text-xl font-bold text-stone-900 italic">
            «{game.captain.shipName}»
          </h3>
        </div>
        <HullBar hull={game.ship.hull} max={type.hull} />
        <Stats type={type} />
        <Refit
          game={game}
          onBuyCannons={onBuyCannons}
          onSellCannons={onSellCannons}
          onRepair={onRepair}
        />
        <CrewLine game={game} />
        <p className="text-xs text-stone-500">
          Утримання {formatAmount(dailyUpkeep(type.id, upkeepFactorOf(game.career)))} дукатів на
          день. Верф дасть за нього в залік {formatAmount(tradeInValue(game.ship))} дукатів.
        </p>
      </div>
    </article>
  )
}

/** Who sails her and how fast that makes her; the crew is hired in the tavern. */
const CrewLine = ({ game }: { game: GameState }) => {
  const { crew, ship } = game
  const { min, max } = SHIP_TYPES[ship.type].crew
  const officers = OFFICER_ROLES.flatMap((role) => {
    const officer = crew[role]
    return officer ? [`${OFFICERS[role].title.toLowerCase()} ${officer.name}`] : []
  })
  return (
    <p className="text-sm text-stone-700">
      <span className="text-stone-500">Команда </span>
      <span className={`font-semibold tabular-nums ${crew.sailors < min ? LOSS_TEXT : ''}`}>
        {crew.sailors}
      </span>{' '}
      з {min}–{max} матросів{officers.length > 0 ? `, ${officers.join(', ')}` : ''}. Іде{' '}
      {formatAmount(game.shipSpeed)} миль на день.
    </p>
  )
}

type RefitProps = Pick<ShipyardPanelProps, 'game' | 'onBuyCannons' | 'onSellCannons' | 'onRepair'>

const SMALL_BUTTON = `inline-flex h-9 min-w-9 items-center justify-center gap-1 whitespace-nowrap ${INK_BUTTON}`

/** Cannons in and out of the gun ports, and the hull mended: one row each. */
const Refit = ({ game, onBuyCannons, onSellCannons, onRepair }: RefitProps) => {
  const { ship, player } = game
  const ports = SHIP_TYPES[ship.type].gunPorts
  const repair = repairCost(ship)
  const refund = Math.round(CANNON_PRICE * CANNON_BUYBACK_SHARE)
  const price = cannonPriceFor(game)
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-14 shrink-0 text-stone-500">Гармати</span>
        <button
          type="button"
          onClick={() => onSellCannons(1)}
          disabled={ship.cannons === 0}
          aria-label={`Продати гармату за ${refund}`}
          title={`Продати за ${refund}`}
          className={SMALL_BUTTON}
        >
          −
        </button>
        <span className="w-12 text-center font-semibold tabular-nums">
          {ship.cannons}/{ports}
        </span>
        <button
          type="button"
          onClick={() => onBuyCannons(1)}
          disabled={ship.cannons >= ports || player.gold < price}
          aria-label={`Купити гармату за ${price}`}
          className={SMALL_BUTTON}
        >
          +
          <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
            <Coin className="h-3.5 w-3.5" />
            {price}
          </span>
        </button>
        <span className="text-xs text-stone-500">продаж назад за {refund}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-14 shrink-0 text-stone-500">Ремонт</span>
        {repair === 0 ? (
          <span className="text-stone-600 italic">Корпус цілий</span>
        ) : (
          <button
            type="button"
            onClick={onRepair}
            disabled={player.gold < repairCostPerPoint(ship.type)}
            className={SMALL_BUTTON}
          >
            Полагодити
            <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
              <Coin className="h-3.5 w-3.5" />
              {formatAmount(repair)}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

const HullBar = ({ hull, max }: { hull: number; max: number }) => (
  <div className="flex items-center gap-2 text-sm">
    <span className="w-14 shrink-0 text-stone-500">Корпус</span>
    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-stone-300/70">
      <span
        className="block h-full rounded-full bg-[#7a4a22]"
        style={{ width: `${Math.round((hull / max) * 100)}%` }}
      />
    </span>
    <span className="shrink-0 tabular-nums">
      {formatAmount(hull)}/{formatAmount(max)}
    </span>
  </div>
)

type StatsProps = { type: ShipType; cannons?: number; compare?: ShipType }

/** Hold, speed, hull, gun ports and crew; against the player's ship when `compare` is given. */
const Stats = ({ type, cannons, compare }: StatsProps) => (
  <dl className="grid grid-cols-3 gap-x-3 gap-y-1 text-sm sm:grid-cols-5">
    <Stat label="Трюм" value={type.hold} base={compare?.hold} />
    <Stat label="Миль/день" value={type.speed} base={compare?.speed} />
    <Stat label="Корпус" value={type.hull} base={compare?.hull} />
    <Stat
      label="Гармат, макс."
      value={type.gunPorts}
      base={compare?.gunPorts}
      shown={cannons === undefined ? undefined : `${cannons}/${type.gunPorts}`}
    />
    <Stat label="Команда" value={type.crew.min} shown={`${type.crew.min}–${type.crew.max}`} />
  </dl>
)

type StatProps = {
  label: string
  value: number
  base?: number | undefined
  shown?: string | undefined
}

const Stat = ({ label, value, base, shown }: StatProps) => {
  const tone = base === undefined || base === value ? '' : value > base ? GAIN_TEXT : LOSS_TEXT
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-stone-500">{label}</dt>
      <dd className={`font-semibold tabular-nums ${tone || 'text-stone-900'}`}>
        {shown ?? formatAmount(value)}
      </dd>
    </div>
  )
}

type ShipOfferProps = { game: GameState; type: ShipTypeId; action: Action; second?: Action }

const ShipOffer = ({ game, type, action, second }: ShipOfferProps) => {
  const spec: ShipType = SHIP_TYPES[type]
  return (
    <article className={CARD}>
      <header className="flex items-center gap-3">
        <ShipPicture type={type} className="h-16 w-20 shrink-0" />
        <div className="min-w-0">
          <h4 className="truncate font-serif text-lg font-semibold text-stone-900">{spec.name}</h4>
          <p className="truncate text-xs text-stone-500">
            {ROLE_NAME[spec.role]} · {spec.origin}
          </p>
          <p className="text-sm text-stone-700 tabular-nums">
            Ціна {formatAmount(spec.price)} дукатів
          </p>
        </div>
      </header>
      <Stats type={spec} compare={SHIP_TYPES[game.ship.type]} />
      <ActionButton action={action} />
      {second && <ActionButton action={second} isSecondary />}
    </article>
  )
}

type ActionButtonProps = { action: Action; isSecondary?: boolean }

const ActionButton = ({ action, isSecondary = false }: ActionButtonProps) => (
  <div className="flex flex-col gap-1">
    <button
      type="button"
      onClick={action.onClick}
      disabled={action.blocked !== undefined}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap ${
        isSecondary ? `${INK_BUTTON} py-2` : SEAL_BUTTON
      }`}
    >
      {action.label}
      {action.ducats !== undefined && (
        <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
          <Coin className="h-4 w-4" />
          {formatAmount(action.ducats)}
        </span>
      )}
    </button>
    <p className={`text-xs ${action.blocked ? LOSS_TEXT : 'text-stone-500'}`}>
      {action.blocked ?? action.note}
    </p>
  </div>
)

const OrderCard = ({ game, portId, onCollectShip }: ShipyardPanelProps) => {
  const { order } = game
  if (!order) return null
  const spec = SHIP_TYPES[order.type]
  const daysLeft = order.readyDay - game.day
  const isHere = order.portId === portId
  const deal = shipDeal(game.ship, order.type, order.paid)
  const blocked =
    daysLeft > 0
      ? undefined
      : cargoLoad(game.player) > spec.hold
        ? 'Твій вантаж не влізе в її трюм'
        : game.player.gold < deal.due
          ? 'Не вистачає грошей на решту'
          : undefined
  return (
    <article className={`${CARD} flex-row items-start border-amber-900/50 sm:items-center`}>
      <ShipPicture type={order.type} className="h-16 w-20 shrink-0 sm:h-20 sm:w-28" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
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
        {isHere && daysLeft <= 0 && (
          <ActionButton
            action={{
              label: 'Забрати',
              ducats: Math.max(0, deal.due),
              ...(blocked && { blocked }),
              note: dealNote(deal.tradeIn, deal.cannonsSold, deal.cannonRefund),
              onClick: onCollectShip,
            }}
          />
        )}
        {!isHere && <p className="text-xs text-stone-500">Забрати можна лише там, де будують.</p>}
      </div>
    </article>
  )
}

/** Where to go for the ships this yard does not build. */
const OtherYards = ({ portId }: { portId: PortId }) => (
  <div className="text-xs text-stone-500">
    <p className="mb-1">Інші верфі будують свої кораблі:</p>
    <ul className="flex flex-col gap-0.5">
      {PORT_IDS.filter((id) => id !== portId).map((id) => (
        <li key={id}>
          <span className="font-semibold text-stone-700">{PORTS[id].name}:</span>{' '}
          {SHIPYARD_TYPES[id].map((type) => SHIP_TYPES[type].name.toLowerCase()).join(', ')}
        </li>
      ))}
    </ul>
  </div>
)
