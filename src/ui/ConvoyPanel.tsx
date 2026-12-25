import { NPCS } from '../data/fleet.ts'
import { useState } from 'react'
import type { Island } from '../engine/island.ts'
import { isBreadShort } from '../engine/islandSupplies.ts'
import { GOOD_IDS, GOODS } from '../data/goods.ts'
import { OPEN_PORT_IDS, PORT_FROM, PORTS, portTo, type PortId } from '../data/ports.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  convoyDailyCost,
  convoyLoad,
  convoySpeed,
  daysToIsland,
  convoysOf,
  recentProfit,
  type Convoy,
  type ConvoyOrder,
  type ConvoyOrderKind,
  type ConvoyLogEntry,
  type ConvoyNote,
  type ConvoyRoute,
  type SupplyRun,
} from '../engine/convoys.ts'
import { milesLeft } from '../engine/voyage.ts'
import {
  fleetMates,
  fleetCaptainLevel,
  type ConvoyCaptain,
} from '../engine/fleetCaptains.ts'
import { matesLine } from './matesText.ts'
import { fleetCaptainProgress, fleetCaptainSkills, fleetCaptainTitle } from './fleetCaptainText.ts'
import { tradeInValue } from '../engine/shipyard.ts'
import { canSupplyIsland, cannonPriceFor, fleetLimitOf, type GameState } from '../state/game.ts'
import type { EstatePerks } from '../engine/production.ts'
import { formatAmount, formatDays, formatDucats, formatSignedDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { RouteWizard } from './RouteWizard.tsx'
import { stopDuties } from './routeText.ts'
import { SupplyDialog } from './SupplyDialog.tsx'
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
  /** Sets the captain to carrying supplies from a port to the island. */
  supply: (id: string, port: PortId) => void
  arm: (id: string) => void
  /** Sends the captain an order to carry out in a port, wherever he is now. */
  order: (id: string, order: ConvoyOrder) => void
  /** Sells or pays off a ship lying in the player's own port, on the spot. */
  settle: (id: string, kind: 'sell' | 'dismiss') => void
}

const CARD = 'flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'

/** A hair-thin bar of how far the captain is toward his next level. */
const CaptainProgress = ({ captain }: { captain: ConvoyCaptain }) => (
  <span
    className="block h-1 w-full overflow-hidden rounded-full bg-amber-900/15"
    role="progressbar"
    aria-label={`Досвід до рівня ${fleetCaptainLevel(captain) + 1}`}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(fleetCaptainProgress(captain) * 100)}
  >
    <span
      className="block h-full rounded-full bg-amber-700/70"
      style={{ width: `${Math.round(fleetCaptainProgress(captain) * 100)}%` }}
    />
  </span>
)

/** Where the ship is and what she is doing, in a few words. */
const ORDER_GOAL = {
  recall: 'і чекатиме наказу',
  dismiss: 'щоб розпустити команду',
  sell: 'щоб продати вантаж і корабель',
} as const satisfies Record<ConvoyOrderKind, string>

const daysLeftOf = (convoy: Convoy, perks?: EstatePerks): string => {
  const miles = convoy.course ? milesLeft(convoy.course) : 0
  return formatDays(Math.max(1, Math.ceil(miles / Math.max(1, convoySpeed(convoy, perks)))))
}

/** What a ship on the supply run is about, and why she lies in port if she does. */
const supplyStatus = (
  convoy: Convoy,
  { port, leg }: SupplyRun,
  island: Island | undefined,
  perks?: EstatePerks,
): string => {
  const isLeaving = convoy.port === port && convoy.restDays > 0
  if (leg === 'island') {
    if (convoy.course) return `Везе припаси на острів, ще ${daysLeftOf(convoy, perks)}`
    return `Вантажить припаси в порту ${PORTS[port].name}`
  }
  if (convoy.course) return `Пливе ${portTo(port)} по припаси, ще ${daysLeftOf(convoy, perks)}`
  if (!convoy.port) return 'Стоїть біля острова, вивантажує припаси'
  if (convoy.port !== port) return `Вирушає ${portTo(port)} по припаси`
  if (isLeaving || !island) return `Стоїть у порту ${PORTS[port].name}`
  return isBreadShort(island, daysToIsland(convoy, port, perks))
    ? `Стоїть у порту ${PORTS[port].name}: хліба не купити, бракує грошей або він задорогий`
    : `Стоїть у порту ${PORTS[port].name}, доки на острові не набереться потреб на рейс`
}

const statusOf = (convoy: Convoy, island?: Island, perks?: EstatePerks): string => {
  if (!convoy.captain) return `Стоїть без капітана в порту ${PORTS[convoy.port ?? 'lisbon'].name}`
  if (convoy.order) {
    const goal = ORDER_GOAL[convoy.order.kind]
    if (!convoy.course) return `За наказом іде ${portTo(convoy.order.port)}, ${goal}`
    return `За наказом пливе ${portTo(convoy.order.port)}, ${goal}, ще ${daysLeftOf(convoy, perks)}`
  }
  if (convoy.supply) return supplyStatus(convoy, convoy.supply, island, perks)
  if (!convoy.route) return `Без наказу в порту ${PORTS[convoy.port ?? 'lisbon'].name}`
  if (convoy.course) {
    const stop = convoy.route.stops[convoy.next % convoy.route.stops.length]
    return `У морі ${stop ? portTo(stop.port) : ''}, ще ${daysLeftOf(convoy, perks)}`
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
  promoted: 'капітан піднявся в рівні',
} as const satisfies Record<ConvoyNote, string>

const logLine = (entry: ConvoyLogEntry): string => {
  const where = entry.pirate
    ? `У морі, ${NPCS[entry.pirate].name}: `
    : entry.given
      ? 'Острів: '
      : entry.port
        ? `${PORTS[entry.port].name}: `
        : ''
  const parts = [
    entry.sold.length > 0 ? `продав ${dealsText(entry.sold)}` : '',
    entry.bought.length > 0 ? `купив ${dealsText(entry.bought)}` : '',
    entry.stored ? `здав на склад ${unitsText(entry.stored)}` : '',
    entry.given && entry.given.length > 0 ? `віддав ${unitsText(entry.given)}` : '',
    entry.loaded ? `узяв зі складу ${unitsText(entry.loaded)}` : '',
    entry.note === 'promoted' && entry.level
      ? `капітан досяг рівня ${entry.level}`
      : entry.note
        ? NOTE_TEXT[entry.note]
        : '',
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
          Флот · під капітанами {convoys.length}/{fleetLimitOf(game)}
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
  const [isSupplying, setSupplying] = useState(false)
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
            {convoy.captain.name} · {fleetCaptainTitle(convoy.captain)}
          </span>
        )}
      </header>
      {convoy.captain && (
        <>
          <CaptainProgress captain={convoy.captain} />
          <p className="text-xs text-stone-600">{fleetCaptainSkills(convoy.captain)} {matesLine(fleetMates(convoy.captain))}</p>
        </>
      )}
      <p className="text-sm text-stone-800">{statusOf(convoy, game.island, game.estate.perks)}</p>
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
        · утримання {formatDucats(convoyDailyCost(convoy, game.estate.perks))}/день
      </p>
      {convoy.route && <RouteSummary route={convoy.route} />}
      {convoy.supply && (
        <p className="text-sm font-semibold text-stone-800">
          {`Припаси на острів ${PORT_FROM[convoy.supply.port]}`}
        </p>
      )}
      {convoy.captain && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
          >
            {convoy.route ? 'Змінити маршрут' : 'Дати маршрут'}
          </button>
          {canSupplyIsland(game) && (
            <button
              type="button"
              onClick={() => setSupplying(true)}
              className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
            >
              {convoy.supply ? 'Змінити рейс' : 'Припаси на острів'}
            </button>
          )}
        </div>
      )}
      {isSupplying && (
        <SupplyDialog
          game={game}
          convoy={convoy}
          onSave={(port) => {
            actions.supply(convoy.id, port)
            setSupplying(false)
          }}
          onStop={() => {
            actions.setRoute(convoy.id, undefined)
            setSupplying(false)
          }}
          onClose={() => setSupplying(false)}
        />
      )}
      {isEditing && (
        <RouteWizard
          game={game}
          convoy={convoy}
          onSave={(route) => {
            actions.setRoute(convoy.id, route)
            setEditing(false)
          }}
          onClose={() => setEditing(false)}
        />
      )}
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
  const bound =
    convoy.supply?.port ?? convoy.route?.stops[convoy.next % convoy.route.stops.length]?.port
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

const RouteSummary = ({ route }: { route: ConvoyRoute }) => (
  <div className="flex flex-col gap-0.5 text-sm text-stone-800">
    <p className="font-semibold">
      {route.stops.map((stop) => PORTS[stop.port].name).join(' → ')} ↺
    </p>
    <ul className="flex flex-col gap-0.5">
      {route.stops.map((stop, index) => (
        <li key={`${stop.port}-${index}`} className="text-stone-600">
          {PORTS[stop.port].name}: {stopDuties(stop)}
        </li>
      ))}
    </ul>
    <p className="text-xs text-stone-500">
      Продає, коли ціна на {Math.round(route.sellMargin * 100)}% вища за купівлю
    </p>
  </div>
)

