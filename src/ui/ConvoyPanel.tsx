import { NPCS } from '../data/fleet.ts'
import { useState } from 'react'
import { CONVOY_CAPTAINS, CONVOY_SKILLS, MAX_CONVOYS, MAX_ROUTE_STOPS } from '../data/convoys.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import { OPEN_PORT_IDS, PORT_IDS, PORTS, portTo, type PortId } from '../data/ports.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  captainAdvance,
  convoyCaptainInTavern,
  convoyCrew,
  convoyDailyCost,
  convoyLoad,
  convoySpeed,
  convoysOf,
  idleConvoyIn,
  recentProfit,
  SAILOR_HIRE_COST,
  simpleRoute,
  type Convoy,
  type ConvoyOrder,
  type ConvoyOrderKind,
  type ConvoyLogEntry,
  type ConvoyNote,
  type ConvoyRoute,
  type RouteStop,
} from '../engine/convoys.ts'
import { milesLeft } from '../engine/voyage.ts'
import { tradeInValue } from '../engine/shipyard.ts'
import { cannonPriceFor, type GameState } from '../state/game.ts'
import { formatAmount, formatDays, formatDucats, formatSignedDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import {
  GAIN_TEXT,
  INK_BUTTON,
  INK_INPUT,
  LOSS_TEXT,
  PARCHMENT_CARD,
  SEAL_BUTTON,
} from './theme.ts'

export type ConvoyActions = {
  hire: () => void
  setRoute: (id: string, route: ConvoyRoute | undefined) => void
  arm: (id: string) => void
  /** Sends the captain an order to carry out in a port, wherever he is now. */
  order: (id: string, order: ConvoyOrder) => void
  /** Sells or pays off a ship lying in the player's own port, on the spot. */
  settle: (id: string, kind: 'sell' | 'dismiss') => void
}

const CARD = 'flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'

const stars = (skill: number): string =>
  '★'.repeat(skill) + '☆'.repeat(CONVOY_SKILLS.length - skill)

/** In the tavern: a captain looking for a ship, when the player has one waiting here. */
export const TavernConvoyCaptain = ({
  game,
  portId,
  onHire,
}: {
  game: GameState
  portId: PortId
  onHire: () => void
}) => {
  const idle = idleConvoyIn(game.convoys, portId)
  if (!idle) return null
  const captain = convoyCaptainInTavern(portId, game.day, game.convoys)
  const spec = CONVOY_CAPTAINS[captain.skill]
  const crew = convoyCrew(idle.ship.type)
  const advance = captainAdvance(captain.skill) + crew * SAILOR_HIRE_COST
  const canPay = game.player.gold >= advance
  return (
    <article className={CARD}>
      <h3 className="font-serif text-lg font-semibold text-stone-900">Капітан шукає корабель</h3>
      <p className="text-sm text-stone-800">
        {captain.name} <span className="text-amber-800">{stars(captain.skill)}</span> · {spec.title}
      </p>
      <p className="text-sm text-stone-600">
        Візьме «{idle.name}» і сам набере {crew} матросів. Платня {spec.wage} дук. на день, матросам
        по 1, бере собі третину прибутку з кожного рейсу.
        {spec.skim > 0 && ` Прилипає до рук ${Math.round(spec.skim * 100)}%.`} Швидкість{' '}
        {Math.round(spec.pace * 100)}% від найкращої.
      </p>
      <button
        type="button"
        onClick={onHire}
        disabled={!canPay}
        className={`inline-flex items-center justify-center gap-2 self-start whitespace-nowrap ${SEAL_BUTTON}`}
      >
        Найняти
        <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
          <Coin className="h-4 w-4" />
          {formatAmount(advance)}
        </span>
      </button>
      <p className={`text-xs ${canPay ? 'text-stone-500' : LOSS_TEXT}`}>
        {canPay ? 'Аванс за 5 днів і найм матросів.' : 'Не вистачає грошей на аванс.'}
      </p>
    </article>
  )
}

/** Where the ship is and what she is doing, in a few words. */
const ORDER_GOAL = {
  recall: 'і чекатиме наказу',
  dismiss: 'щоб розпустити команду',
  sell: 'щоб продати вантаж і корабель',
} as const satisfies Record<ConvoyOrderKind, string>

const statusOf = (convoy: Convoy): string => {
  if (!convoy.captain) return `Стоїть без капітана в порту ${PORTS[convoy.port ?? 'lisbon'].name}`
  if (convoy.order) {
    const goal = ORDER_GOAL[convoy.order.kind]
    if (!convoy.course) return `За наказом іде ${portTo(convoy.order.port)}, ${goal}`
    const days = Math.max(1, Math.ceil(milesLeft(convoy.course) / Math.max(1, convoySpeed(convoy))))
    return `За наказом пливе ${portTo(convoy.order.port)}, ${goal}, ще ${formatDays(days)}`
  }
  if (!convoy.route) return `Без наказу в порту ${PORTS[convoy.port ?? 'lisbon'].name}`
  if (convoy.course) {
    const stop = convoy.route.stops[convoy.next % convoy.route.stops.length]
    const days = Math.max(1, Math.ceil(milesLeft(convoy.course) / Math.max(1, convoySpeed(convoy))))
    return `У морі ${stop ? portTo(stop.port) : ''}, ще ${formatDays(days)}`
  }
  return `Вантажиться в порту ${PORTS[convoy.port ?? 'lisbon'].name}`
}

const cargoText = (convoy: Convoy): string => {
  const lots = GOOD_IDS.filter((goodId) => (convoy.cargo[goodId]?.quantity ?? 0) > 0)
  if (lots.length === 0) return 'Трюм порожній'
  return `Вантаж: ${lots
    .map(
      (goodId) =>
        `${GOODS[goodId].name.toLowerCase()} ${formatAmount(convoy.cargo[goodId]?.quantity ?? 0)}`,
    )
    .join(', ')} з ${SHIP_TYPES[convoy.ship.type].hold}`
}

const dealsText = (deals: ConvoyLogEntry['sold']): string =>
  deals
    .map(
      ({ goodId, units, ducats }) =>
        `${GOODS[goodId].name.toLowerCase()} ${units} за ${formatAmount(ducats)}`,
    )
    .join(', ')

const unitsText = (deals: ConvoyLogEntry['sold']): string =>
  deals.map(({ goodId, units }) => `${GOODS[goodId].name.toLowerCase()} ${units}`).join(', ')

const NOTE_TEXT = {
  'no-gold': 'не вистачило грошей на закупівлю',
  unpaid: 'людям не заплатили',
  quit: 'капітан пішов, бо не платили',
  'no-path': 'не знайшов шляху морем',
  escaped: 'утік від піратів',
  'beat-pirates': 'відбився від піратів',
  robbed: 'пірати забрали весь вантаж',
  repaired: 'полагодив корпус на верфі',
  recalled: 'прибув за наказом, чекає',
  dismissed: 'команду розпущено, корабель стоїть у порту',
} as const satisfies Record<ConvoyNote, string>

const logLine = (entry: ConvoyLogEntry): string => {
  const where = entry.pirate
    ? `У морі, ${NPCS[entry.pirate].name}: `
    : entry.port
      ? `${PORTS[entry.port].name}: `
      : ''
  const parts = [
    entry.sold.length > 0 ? `продав ${dealsText(entry.sold)}` : '',
    entry.bought.length > 0 ? `купив ${dealsText(entry.bought)}` : '',
    entry.stored ? `здав на склад ${unitsText(entry.stored)}` : '',
    entry.loaded ? `узяв зі складу ${unitsText(entry.loaded)}` : '',
    entry.note ? NOTE_TEXT[entry.note] : '',
  ].filter(Boolean)
  return `${where}${parts.length > 0 ? parts.join('; ') : 'нічого не вигідно'}`
}

/** On the map: every ship the player has sent out, with her route and her log. */
export const ConvoysCard = ({
  game,
  actions,
  onClose,
}: {
  game: GameState
  actions: ConvoyActions
  onClose: () => void
}) => {
  const convoys = convoysOf(game.convoys)
  return (
    <div
      className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-7rem)] flex-col gap-2 px-3 py-3 font-serif`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-stone-900">
          Флот · під капітанами {convoys.length}/{MAX_CONVOYS}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xl leading-none text-stone-500 hover:text-stone-900"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>
      <div className="overflow-y-auto">
        <FleetList game={game} actions={actions} />
      </div>
    </div>
  )
}

/** Every ship of the player's: his own, then each one under a hired captain, with her orders. */
export const FleetList = ({ game, actions }: { game: GameState; actions: ConvoyActions }) => {
  const convoys = convoysOf(game.convoys)
  return (
    <div className="flex flex-col gap-3 font-sans">
      <p className="text-sm text-stone-700">
        «{game.captain.shipName}» · {SHIP_TYPES[game.ship.type].name}: під твоєю командою.
      </p>
      {convoys.length === 0 && (
        <p className="text-sm text-stone-500">
          Купи на верфі ще один корабель «для конвою», найми в таверні капітана й дай йому маршрут:
          він возитиме товари сам.
        </p>
      )}
      {convoys.map((convoy) => (
        <ConvoyEntry key={convoy.id} game={game} convoy={convoy} actions={actions} />
      ))}
    </div>
  )
}

const ConvoyEntry = ({
  game,
  convoy,
  actions,
}: {
  game: GameState
  convoy: Convoy
  actions: ConvoyActions
}) => {
  const [isEditing, setEditing] = useState(false)
  const month = recentProfit(convoy, game.day, 30)
  const here = game.location.kind === 'port' ? game.location.portId : undefined
  const isHere = here !== undefined && convoy.port === here && !convoy.course
  const spec = SHIP_TYPES[convoy.ship.type]
  const hullShare = convoy.ship.hull / spec.hull
  const canArm = isHere && convoy.ship.cannons < spec.gunPorts
  return (
    <article className={CARD}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h4 className="font-serif text-base font-semibold text-stone-900">
          «{convoy.name}» · {SHIP_TYPES[convoy.ship.type].name}
        </h4>
        {convoy.captain && (
          <span className="text-xs text-stone-600">
            {convoy.captain.name}{' '}
            <span className="text-amber-800">{stars(convoy.captain.skill)}</span>
          </span>
        )}
      </header>
      <p className="text-sm text-stone-800">{statusOf(convoy)}</p>
      <p className="text-xs text-stone-600">{cargoText(convoy)}</p>
      <p className="text-xs text-stone-600 tabular-nums">
        Корпус{' '}
        <span className={hullShare < 0.5 ? LOSS_TEXT : ''}>{Math.round(hullShare * 100)}%</span> ·
        гармат {convoy.ship.cannons}/{spec.gunPorts} · матросів {convoy.sailors}
      </p>
      <p className="text-xs text-stone-600 tabular-nums">
        За 30 днів:{' '}
        <span className={month >= 0 ? GAIN_TEXT : LOSS_TEXT}>{formatSignedDucats(month)}</span> ·
        усього:{' '}
        <span className={convoy.earned >= 0 ? GAIN_TEXT : LOSS_TEXT}>
          {formatSignedDucats(Math.round(convoy.earned))}
        </span>{' '}
        · утримання {formatDucats(convoyDailyCost(convoy))}/день
      </p>
      {convoy.route && !isEditing && <RouteSummary route={convoy.route} />}
      {convoy.captain &&
        (isEditing ? (
          <RouteEditor
            convoy={convoy}
            warehousePorts={warehousePorts(game)}
            onSave={(route) => {
              actions.setRoute(convoy.id, route)
              setEditing(false)
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={`self-start whitespace-nowrap ${INK_BUTTON}`}
          >
            {convoy.route ? 'Змінити маршрут' : 'Дати маршрут'}
          </button>
        ))}
      {convoy.log.length > 0 && (
        <details className="text-xs text-stone-600">
          <summary className="cursor-pointer">Журнал</summary>
          <ol className="mt-1 flex flex-col gap-0.5">
            {[...convoy.log].reverse().map((entry, index) => (
              <li key={`${entry.day}-${index}`}>
                <span className="text-stone-500 tabular-nums">День {entry.day}.</span>{' '}
                {logLine(entry)}
                {entry.profit !== 0 && (
                  <span className={entry.profit > 0 ? GAIN_TEXT : LOSS_TEXT}>
                    {' '}
                    ({formatSignedDucats(Math.round(entry.profit))})
                  </span>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
      {canArm && (
        <button
          type="button"
          onClick={() => actions.arm(convoy.id)}
          disabled={game.player.gold < cannonPriceFor(game)}
          className={`inline-flex items-center gap-1 self-start whitespace-nowrap ${INK_BUTTON}`}
        >
          + Гармата
          <Coin className="h-4 w-4" />
          {formatAmount(cannonPriceFor(game))}
        </button>
      )}
      <FleetOrders game={game} convoy={convoy} isHere={isHere} actions={actions} />
    </article>
  )
}

/**
 * What the player can do with a ship: on the spot when she lies in his port,
 * by letter to her captain when she is elsewhere.
 */
const FleetOrders = ({
  game,
  convoy,
  isHere,
  actions,
}: {
  game: GameState
  convoy: Convoy
  isHere: boolean
  actions: ConvoyActions
}) => {
  const price = tradeInValue(convoy.ship)
  const here = game.location.kind === 'port' ? game.location.portId : undefined
  const bound = convoy.route?.stops[convoy.next % convoy.route.stops.length]?.port
  const [port, setPort] = useState<PortId>(
    convoy.order?.port ?? here ?? convoy.port ?? bound ?? 'lisbon',
  )
  const [confirming, setConfirming] = useState<ConvoyOrderKind | undefined>()
  const hasCargo = convoyLoad(convoy.cargo) > 0
  const cargoNote = hasCargo ? ' Вантаж продасть на ринку за будь-яку ціну.' : ''
  if (isHere) {
    return (
      <div className="flex flex-col gap-1 border-t border-amber-900/20 pt-2">
        <p className="text-xs text-stone-600">
          Корабель тут, поруч із тобою. Верф дасть за нього {formatDucats(price)} (половину ціни без
          ремонту).{hasCargo ? ' Вантаж спершу піде на ринок.' : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <ConfirmButton
            label="Продати"
            confirmLabel={`Так, продати за ${formatAmount(price)}`}
            isConfirming={confirming === 'sell'}
            onAsk={() => setConfirming('sell')}
            onCancel={() => setConfirming(undefined)}
            onConfirm={() => actions.settle(convoy.id, 'sell')}
          />
          {convoy.captain && (
            <ConfirmButton
              label="Розформувати"
              confirmLabel="Так, розпустити команду"
              isConfirming={confirming === 'dismiss'}
              onAsk={() => setConfirming('dismiss')}
              onCancel={() => setConfirming(undefined)}
              onConfirm={() => actions.settle(convoy.id, 'dismiss')}
            />
          )}
        </div>
      </div>
    )
  }
  if (!convoy.captain) {
    return (
      <p className="border-t border-amber-900/20 pt-2 text-xs text-stone-600">
        Без капітана корабель нікуди не піде. Продати його можна, коли сам прибудеш у{' '}
        {PORTS[convoy.port ?? 'lisbon'].name}, або найми там у таверні капітана.
      </p>
    )
  }
  const send = (kind: ConvoyOrderKind) => {
    setConfirming(undefined)
    actions.order(convoy.id, { kind, port })
  }
  return (
    <div className="flex flex-col gap-1.5 border-t border-amber-900/20 pt-2">
      <label className="flex flex-wrap items-center gap-2 text-sm text-stone-800">
        Наказ: пливти в
        <select
          value={port}
          onChange={(event) => setPort(event.target.value as PortId)}
          className={INK_INPUT}
        >
          {OPEN_PORT_IDS.map((id) => (
            <option key={id} value={id}>
              {PORTS[id].name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => send('recall')}
          className={`whitespace-nowrap ${INK_BUTTON}`}
        >
          Відкликати
        </button>
        <ConfirmButton
          label="Розформувати там"
          confirmLabel="Так, розпустити"
          isConfirming={confirming === 'dismiss'}
          onAsk={() => setConfirming('dismiss')}
          onCancel={() => setConfirming(undefined)}
          onConfirm={() => send('dismiss')}
        />
        <ConfirmButton
          label="Продати там"
          confirmLabel={`Так, продати ≈${formatAmount(price)}`}
          isConfirming={confirming === 'sell'}
          onAsk={() => setConfirming('sell')}
          onCancel={() => setConfirming(undefined)}
          onConfirm={() => send('sell')}
        />
      </div>
      <p className="text-xs text-stone-500">
        Відкликати: капітан припливе й чекатиме. Розформувати: розрахує людей і залишить корабель у
        порту. Продати: верф дасть ≈{formatDucats(price)}, гроші прийдуть тобі.{cargoNote}
      </p>
    </div>
  )
}

/** In the yard: the player's other ships lying in this port, to sell or pay off on the spot. */
export const HarbourFleet = ({
  game,
  portId,
  actions,
}: {
  game: GameState
  portId: PortId
  actions: ConvoyActions
}) => {
  const ships = convoysOf(game.convoys).filter((convoy) => convoy.port === portId && !convoy.course)
  if (ships.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-serif text-lg font-semibold text-stone-900">Твої кораблі в гавані</h3>
      {ships.map((convoy) => (
        <article key={convoy.id} className={CARD}>
          <h4 className="font-serif text-base font-semibold text-stone-900">
            «{convoy.name}» · {SHIP_TYPES[convoy.ship.type].name}
          </h4>
          <p className="text-xs text-stone-600">
            {convoy.captain
              ? `Капітан ${convoy.captain.name}, матросів ${convoy.sailors}`
              : 'Без капітана'}{' '}
            · корпус {Math.round((convoy.ship.hull / SHIP_TYPES[convoy.ship.type].hull) * 100)}% ·{' '}
            {cargoText(convoy)}
          </p>
          <FleetOrders game={game} convoy={convoy} isHere actions={actions} />
        </article>
      ))}
    </div>
  )
}

/** A button that asks once more before an act that cannot be undone. */
const ConfirmButton = ({
  label,
  confirmLabel,
  isConfirming,
  onAsk,
  onCancel,
  onConfirm,
}: {
  label: string
  confirmLabel: string
  isConfirming: boolean
  onAsk: () => void
  onCancel: () => void
  onConfirm: () => void
}) =>
  isConfirming ? (
    <span className="inline-flex flex-wrap gap-2">
      <button type="button" onClick={onConfirm} className={`whitespace-nowrap ${SEAL_BUTTON}`}>
        {confirmLabel}
      </button>
      <button type="button" onClick={onCancel} className={`whitespace-nowrap ${INK_BUTTON}`}>
        Ні
      </button>
    </span>
  ) : (
    <button type="button" onClick={onAsk} className={`whitespace-nowrap ${INK_BUTTON}`}>
      {label}
    </button>
  )

const stopText = (stop: RouteStop): string => {
  const parts = [
    stop.unload ? `здає на склад ${GOODS[stop.unload].name.toLowerCase()}` : '',
    stop.load ? `бере зі складу ${GOODS[stop.load].name.toLowerCase()}` : '',
    stop.buy ? `купує ${GOODS[stop.buy.good].name.toLowerCase()} до ${stop.buy.maxPrice}` : '',
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'лише продає'
}

const RouteSummary = ({ route }: { route: ConvoyRoute }) => (
  <ol className="flex flex-col gap-0.5 text-sm text-stone-800">
    {route.stops.map((stop, index) => (
      <li key={`${stop.port}-${index}`}>
        {index + 1}. {PORTS[stop.port].name}
        <span className="text-stone-600">: {stopText(stop)}</span>
      </li>
    ))}
    <li className="text-xs text-stone-500">
      Продає, коли ціна на {Math.round(route.sellMargin * 100)}% вища за купівлю
    </li>
  </ol>
)

/** Price a captain may pay by default: a fifth under the usual price, so he buys only cheap. */
const defaultMaxPrice = (goodId: GoodId): number => Math.round(GOODS[goodId].basePrice * 0.8)

const SELECT =
  'min-w-0 rounded border border-amber-900/40 bg-[#fbf5e4] px-2 py-1.5 text-sm text-stone-900'
const STEP_BUTTON = `inline-flex h-9 w-9 shrink-0 items-center justify-center ${INK_BUTTON} px-0`

/** Ports where the player keeps a warehouse, where a convoy may load and unload. */
const warehousePorts = (game: GameState): readonly PortId[] =>
  PORT_IDS.filter((id) => game.estate.warehouses[id] !== undefined)

const RouteEditor = ({
  convoy,
  warehousePorts,
  onSave,
  onCancel,
}: {
  convoy: Convoy
  warehousePorts: readonly PortId[]
  onSave: (route: ConvoyRoute) => void
  onCancel: () => void
}) => {
  const start = convoy.port ?? 'lisbon'
  const [route, setRoute] = useState<ConvoyRoute>(
    convoy.route ?? simpleRoute(start, PORT_IDS.find((id) => id !== start) ?? 'antwerp'),
  )
  const setStop = (index: number, stop: RouteStop) =>
    setRoute({ ...route, stops: route.stops.map((other, i) => (i === index ? stop : other)) })
  const removeStop = (index: number) =>
    setRoute({ ...route, stops: route.stops.filter((_, i) => i !== index) })
  const addStop = () => {
    const last = route.stops[route.stops.length - 1]?.port
    const first = route.stops[0]?.port
    const port = PORT_IDS.find((id) => id !== last && id !== first) ?? 'antwerp'
    setRoute({ ...route, stops: [...route.stops, { port }] })
  }
  const isValid = route.stops.every(
    (stop, i) => stop.port !== route.stops[(i + 1) % route.stops.length]?.port,
  )
  return (
    <div className="flex flex-col gap-2 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      {route.stops.map((stop, index) => (
        <StopEditor
          key={index}
          index={index}
          stop={stop}
          hasWarehouse={warehousePorts.includes(stop.port)}
          onChange={(next) => setStop(index, next)}
          onRemove={route.stops.length > 2 ? () => removeStop(index) : undefined}
        />
      ))}
      {route.stops.length < MAX_ROUTE_STOPS && (
        <button
          type="button"
          onClick={addStop}
          className={`self-start whitespace-nowrap ${INK_BUTTON}`}
        >
          + Додати зупинку
        </button>
      )}
      <label className="flex flex-wrap items-center gap-2 text-sm text-stone-700">
        Продавати від
        <span className="flex items-center gap-1">
          <button
            type="button"
            className={STEP_BUTTON}
            aria-label="Менша націнка"
            onClick={() => setRoute({ ...route, sellMargin: Math.max(0, route.sellMargin - 0.05) })}
          >
            −
          </button>
          <span className="w-12 text-center font-semibold tabular-nums">
            +{Math.round(route.sellMargin * 100)}%
          </span>
          <button
            type="button"
            className={STEP_BUTTON}
            aria-label="Більша націнка"
            onClick={() => setRoute({ ...route, sellMargin: Math.min(1, route.sellMargin + 0.05) })}
          >
            +
          </button>
        </span>
        до ціни купівлі
      </label>
      {!isValid && (
        <p className={`text-xs ${LOSS_TEXT}`}>Сусідні зупинки мають бути різними портами.</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!isValid}
          onClick={() => onSave(route)}
          className={`whitespace-nowrap ${SEAL_BUTTON}`}
        >
          Віддати наказ
        </button>
        <button type="button" onClick={onCancel} className={`whitespace-nowrap ${INK_BUTTON}`}>
          Скасувати
        </button>
      </div>
      <p className="text-xs text-stone-500">
        Наказ дійде листом, де б корабель не був. Звичайна ціна товару вказана в дужках. Брати й
        здавати товар можна там, де в тебе склад.
      </p>
    </div>
  )
}

const StopEditor = ({
  index,
  stop,
  hasWarehouse,
  onChange,
  onRemove,
}: {
  index: number
  stop: RouteStop
  hasWarehouse: boolean
  onChange: (stop: RouteStop) => void
  onRemove: (() => void) | undefined
}) => {
  const buy = stop.buy
  const step = buy ? Math.max(1, Math.round(GOODS[buy.good].basePrice / 20)) : 1
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-xs font-semibold text-stone-600">Зупинка {index + 1}</legend>
      <div className="flex items-center gap-1.5">
        <select
          className={`${SELECT} flex-1`}
          value={stop.port}
          aria-label={`Порт зупинки ${index + 1}`}
          onChange={(event) => {
            const { load: _l, unload: _u, ...rest } = stop
            onChange({ ...rest, port: event.target.value as PortId })
          }}
        >
          {OPEN_PORT_IDS.map((id) => (
            <option key={id} value={id}>
              {PORTS[id].name}
            </option>
          ))}
        </select>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className={STEP_BUTTON}
            aria-label={`Прибрати зупинку ${index + 1}`}
          >
            ×
          </button>
        )}
      </div>
      {hasWarehouse && (
        <>
          <WarehouseChoice
            label="Зі складу"
            value={stop.load}
            onChange={(good) => {
              const { load: _old, ...rest } = stop
              onChange(good ? { ...rest, load: good } : rest)
            }}
          />
          <WarehouseChoice
            label="На склад"
            value={stop.unload}
            onChange={(good) => {
              const { unload: _old, ...rest } = stop
              onChange(good ? { ...rest, unload: good } : rest)
            }}
          />
        </>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-20 shrink-0 text-sm text-stone-700">Купити</span>
        <select
          className={`${SELECT} min-w-[9rem] flex-1`}
          value={buy?.good ?? ''}
          aria-label={`Що купувати на зупинці ${index + 1}`}
          onChange={(event) => {
            const good = event.target.value as GoodId | ''
            if (good === '') {
              const { buy: _none, ...rest } = stop
              onChange(rest)
            } else onChange({ ...stop, buy: { good, maxPrice: defaultMaxPrice(good) } })
          }}
        >
          <option value="">Нічого</option>
          {GOOD_IDS.map((goodId) => (
            <option key={goodId} value={goodId}>
              {GOODS[goodId].name} ({GOODS[goodId].basePrice})
            </option>
          ))}
        </select>
        {buy && (
          <span className="flex items-center gap-1 text-sm text-stone-700">
            до
            <button
              type="button"
              className={STEP_BUTTON}
              aria-label="Дешевше"
              onClick={() =>
                onChange({ ...stop, buy: { ...buy, maxPrice: Math.max(1, buy.maxPrice - step) } })
              }
            >
              −
            </button>
            <input
              className={`${INK_INPUT} w-14`}
              inputMode="numeric"
              aria-label="Найвища ціна"
              value={buy.maxPrice}
              onChange={(event) => {
                const value = Number(event.target.value)
                if (Number.isFinite(value) && value > 0)
                  onChange({ ...stop, buy: { ...buy, maxPrice: Math.round(value) } })
              }}
            />
            <button
              type="button"
              className={STEP_BUTTON}
              aria-label="Дорожче"
              onClick={() => onChange({ ...stop, buy: { ...buy, maxPrice: buy.maxPrice + step } })}
            >
              +
            </button>
          </span>
        )}
      </div>
    </fieldset>
  )
}

/** «Зі складу [товар]»: one good to take from, or leave in, the player's warehouse at a stop. */
const WarehouseChoice = ({
  label,
  value,
  onChange,
}: {
  label: string
  value: GoodId | undefined
  onChange: (good: GoodId | undefined) => void
}) => (
  <div className="flex items-center gap-1.5">
    <span className="w-20 shrink-0 text-sm text-stone-700">{label}</span>
    <select
      className={`${SELECT} flex-1`}
      value={value ?? ''}
      aria-label={label}
      onChange={(event) => onChange((event.target.value || undefined) as GoodId | undefined)}
    >
      <option value="">Нічого</option>
      {GOOD_IDS.map((goodId) => (
        <option key={goodId} value={goodId}>
          {GOODS[goodId].name}
        </option>
      ))}
    </select>
  </div>
)
