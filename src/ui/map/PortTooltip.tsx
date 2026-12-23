import type { ReactNode } from 'react'
import { GOOD_IDS, GOODS, type GoodId } from '../../data/goods.ts'
import { PORTS, isPortOpen, type PortId } from '../../data/ports.ts'
import { PORT_STATE, STATES } from '../../data/states.ts'
import { workshopsIn, type Workshop } from '../../data/workshops.ts'
import { buyCost, pricingAt, sellRevenue, type PortStocks } from '../../engine/market.ts'
import {
  dailyOutput,
  daysOfInputLeft,
  freeWarehouseSpace,
  missingInputs,
  openedIn,
  ownedWorkshop,
  ownsWorkshop,
  warehouseCapacityIn,
  warehouseIn,
} from '../../engine/production.ts'
import { quoteSellAt } from '../../engine/trade.ts'
import { dockedPort, planVoyage, termsIn, toPort, type GameState } from '../../state/game.ts'
import { MapTradeNote } from '../Licence.tsx'
import { PLAGUE_TEXT } from '../useGame.ts'
import { formatAmount, formatDays, formatPrice, formatSignedDucats } from '../format.ts'
import { Coin, GoodIcon } from '../GoodIcon.tsx'
import { GAIN_TEXT, LOSS_TEXT } from '../theme.ts'
import { WorkshopIcon } from '../WorkshopIcon.tsx'
import { ShortageNote, TownBadge } from '../TownNeeds.tsx'
import { CoatOfArms } from './CoatOfArms.tsx'
import { SHIP_TYPES } from '../../data/ships.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK } from '../ships/shipLooks.ts'

type PortTooltipProps = { game: GameState; portId: PortId }

/** A port's card while the pointer is over it: a small chart note in ink on parchment. */
export const PortTooltip = ({ game, portId }: PortTooltipProps) => {
  const port = PORTS[portId]
  if (!isPortOpen(portId)) return <ClosedPortTooltip name={port.name} />
  const stateId = PORT_STATE[portId]
  const isHere = dockedPort(game) === portId
  return (
    <div className="chart-note rounded-md bg-[#f4e9cc] p-1 font-serif text-stone-800 shadow-xl shadow-black/40 ring-1 ring-amber-950/60">
      <div className="rounded-sm border border-amber-900/50 px-3 pt-2 pb-2.5">
        <header className="flex items-center gap-2.5">
          <svg
            viewBox="-12 -13 24 26"
            className="h-10 w-9 shrink-0 drop-shadow-sm"
            aria-hidden="true"
          >
            <CoatOfArms stateId={stateId} x={0} y={0} size={20} />
          </svg>
          <div className="min-w-0">
            <p className="truncate text-lg leading-tight font-bold text-stone-900">{port.name}</p>
            <PortAffiliation game={game} portId={portId} />
          </div>
        </header>
        <RouteLine game={game} portId={portId} isHere={isHere} />
        <PortIntelligence game={game} portId={portId} />
        <p className="mt-0.5 text-xs font-semibold text-amber-900">
          {isHere ? 'Клацни, щоб зайти в порт' : 'Клацни, щоб прокласти курс'}
        </p>
      </div>
    </div>
  )
}

export const PortAffiliation = ({ game, portId }: PortTooltipProps) => {
  const state = STATES[PORT_STATE[portId]].name
  return (
    <p className="text-xs text-stone-600 italic">
      <TownBadge game={game} portId={portId} />
      {state !== PORTS[portId].name && ` · ${state}`}
    </p>
  )
}

/** The same known cargo and workshop information on hover and in the route sheet. */
export const PortIntelligence = ({ game, portId }: PortTooltipProps) => {
  const port = PORTS[portId]
  const prices = knownPrices(game, portId, dockedPort(game) === portId)
  return (
    <>
      <ShortageNote game={game} portId={portId} />
      <Divider />
      <GoodsLine label="Купити дешево" goods={port.produces} price={prices?.buy} />
      <GoodsLine label="Продати дорого" goods={port.consumes} price={prices?.sell} />
      <HoldLine game={game} proceeds={prices?.proceeds} />
      <WorkshopLines game={game} portId={portId} />
      <OrderLine game={game} portId={portId} />
      <Divider />
      <p className="text-xs text-stone-500 italic">
        {prices ? prices.note : 'Ще не був тут: ціни відомі лише з чуток'}
      </p>
    </>
  )
}

/** A port under the plague: its name and the warning, nothing to trade. */
const ClosedPortTooltip = ({ name }: { name: string }) => (
  <div className="chart-note rounded-md bg-[#f4e9cc] p-1 font-serif text-stone-800 shadow-xl shadow-black/40 ring-1 ring-amber-950/60">
    <div className="rounded-sm border border-amber-900/50 px-3 pt-2 pb-2.5">
      <p className="text-lg leading-tight font-bold text-stone-900">{name}</p>
      <p className={`mt-1 max-w-56 text-sm ${LOSS_TEXT}`}>{PLAGUE_TEXT}</p>
    </div>
  </div>
)

type Prices = {
  buy: (goodId: GoodId) => number
  sell: (goodId: GoodId) => number
  proceeds: (goodId: GoodId, quantity: number) => number
  note: string
}

/** Prices today when docked here, else as seen on the last visit, else none. */
const knownPrices = (game: GameState, portId: PortId, isHere: boolean): Prices | undefined => {
  const sighting = game.seenMarkets[portId]
  const stocks: PortStocks | undefined = isHere ? game.market[portId] : sighting?.stocks
  if (!stocks) return undefined
  const daysAgo = isHere || !sighting ? 0 : game.day - sighting.day
  const terms = termsIn(game, portId)
  return {
    buy: (goodId) => buyCost(goodId, stocks[goodId], 1, pricingAt(portId, goodId)) * (1 - terms.buyDiscount),
    sell: (goodId) => sellRevenue(goodId, stocks[goodId], 1, pricingAt(portId, goodId)) * (1 - terms.spread),
    proceeds: (goodId, quantity) => quoteSellAt(stocks, portId, goodId, quantity, terms),
    note: isHere
      ? 'Ціни сьогоднішні'
      : `Відомості про ціни отримано ${daysAgo === 0 ? 'сьогодні' : `${formatDays(daysAgo)} тому`}`,
  }
}

const Divider = () => (
  <div className="my-2 flex items-center gap-1.5 text-amber-900/50" aria-hidden="true">
    <span className="h-px flex-1 bg-current" />
    <span className="text-[0.6rem]">◆</span>
    <span className="h-px flex-1 bg-current" />
  </div>
)

type RouteLineProps = PortTooltipProps & { isHere: boolean }

const RouteLine = ({ game, portId, isHere }: RouteLineProps) => {
  const voyage = planVoyage(game, toPort(portId))
  return (
    <>
      <p className="mt-2 flex items-center gap-1.5 text-sm">
        <SailIcon />
        {isHere ? (
          <span className="font-semibold">«{game.captain.shipName}» тут</span>
        ) : voyage ? (
          <span>
            <span className="font-semibold">{formatDays(voyage.days)}</span> у морі ·{' '}
            {formatAmount(voyage.path.distance)} миль
          </span>
        ) : (
          <span className="text-stone-500">Морем не дістатись</span>
        )}
      </p>
      <MapTradeNote game={game} portId={portId} days={voyage?.days ?? 0} />
    </>
  )
}

type GoodsLineProps = {
  label: string
  goods: readonly GoodId[]
  price: ((goodId: GoodId) => number) | undefined
}

/** One trade tip: the goods as small drawings, each with its price when known. */
const GoodsLine = ({ label, goods, price }: GoodsLineProps) => (
  <div className="mb-1.5">
    <p className="text-[0.65rem] tracking-wider text-stone-500 uppercase">{label}</p>
    <ul className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1">
      {goods.map((goodId) => (
        <li key={goodId} className="flex items-center gap-1 text-sm">
          <GoodIcon goodId={goodId} className="h-7 w-7 shrink-0" />
          <span className="leading-tight">
            {GOODS[goodId].name}
            {price && (
              <span className="flex items-center gap-0.5 font-sans text-xs font-semibold text-amber-900 tabular-nums">
                <Coin className="h-3 w-3" />
                {formatPrice(price(goodId))}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  </div>
)

type HoldLineProps = { game: GameState; proceeds: Prices['proceeds'] | undefined }

/** What the cargo in the hold would fetch here, set against what it cost. */
const HoldLine = ({ game, proceeds }: HoldLineProps) => {
  const carried = GOOD_IDS.filter((goodId) => game.player.cargo[goodId].quantity > 0)
  if (carried.length === 0 || !proceeds) return null
  return (
    <Section title="Твій вантаж, якщо продати тут">
      {carried.map((goodId) => {
        const lot = game.player.cargo[goodId]
        const profit = proceeds(goodId, lot.quantity) - lot.averageCost * lot.quantity
        return (
          <IconRow key={goodId} icon={<GoodIcon goodId={goodId} className="h-6 w-6" />}>
            {GOODS[goodId].name} ×{formatAmount(lot.quantity)}
            <span
              className={`ml-auto font-sans text-xs font-semibold tabular-nums ${profit >= 0 ? GAIN_TEXT : LOSS_TEXT}`}
            >
              {formatSignedDucats(Math.round(profit))}
            </span>
          </IconRow>
        )
      })}
    </Section>
  )
}

/** The player's workshops in this port and what lies in their warehouse. */
/** The ship the player ordered here, while she is being built or waits to be collected. */
const OrderLine = ({ game, portId }: PortTooltipProps) => {
  const { order } = game
  if (order?.portId !== portId) return null
  const daysLeft = order.readyDay - game.day
  return (
    <Section title="Твоє замовлення на верфі">
      <IconRow
        icon={
          <svg viewBox="-27 -34 54 40" className="h-6 w-8" aria-hidden="true">
            <ShipFigure type={order.type} look={PLAYER_LOOK} />
          </svg>
        }
      >
        <span>
          {SHIP_TYPES[order.type].name}:{' '}
          {daysLeft > 0 ? `готова через ${formatDays(daysLeft)}` : 'готова, забирай'}
        </span>
      </IconRow>
    </Section>
  )
}

const WorkshopLines = ({ game, portId }: PortTooltipProps) => {
  const warehouse = warehouseIn(game.estate, portId)
  if (!warehouse) return null
  const owned = workshopsIn(portId)
    .filter((workshop) => ownsWorkshop(game.estate, workshop.id))
    .map((workshop) => ownedWorkshop(game.estate, workshop.id))
  const stored = GOOD_IDS.filter((goodId) => warehouse[goodId].quantity > 0)
  const room = freeWarehouseSpace(warehouse, warehouseCapacityIn(game.estate, portId))
  const workOf = (workshop: Workshop): string => {
    const opened = openedIn(game.estate, workshop.id)
    if (dailyOutput(workshop, warehouse, opened, room) > 0)
      return `працює ще ${formatDays(daysOfInputLeft(workshop, warehouse, opened))}`
    return missingInputs(workshop, warehouse, opened).length > 0
      ? 'простоює, немає сировини'
      : 'простоює, склад повний'
  }
  return (
    <Section title="Твоє господарство">
      {owned.map((workshop) => (
        <IconRow
          key={workshop.id}
          icon={<WorkshopIcon workshopId={workshop.id} className="h-6 w-6" />}
        >
          <span>
            <span className="font-semibold">{workshop.name}</span>
            <span className="block text-xs text-stone-600">
              {workOf(workshop)}
            </span>
          </span>
        </IconRow>
      ))}
      <p className="text-xs text-stone-600">
        Склад:{' '}
        {stored.length === 0
          ? 'порожньо'
          : stored
              .map(
                (goodId) =>
                  `${GOODS[goodId].name.toLowerCase()} ${formatAmount(warehouse[goodId].quantity)}`,
              )
              .join(', ')}
      </p>
    </Section>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mt-1 rounded-sm bg-amber-900/[0.07] px-2 py-1.5">
    <p className="text-[0.65rem] tracking-wider text-stone-500 uppercase">{title}</p>
    <div className="mt-0.5 flex flex-col gap-1">{children}</div>
  </div>
)

const IconRow = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="flex items-center gap-1.5 text-sm">
    <span className="shrink-0">{icon}</span>
    {children}
  </div>
)

/** A small inked sail, for the voyage line. */
const SailIcon = () => (
  <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden="true">
    <g fill="none" stroke="#2f1e0f" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round">
      <path d="M8 1.5 V11" />
      <path d="M8 2.5 Q12.5 6 8.5 9.5 Z" fill="#f4e9cc" />
      <path d="M7.5 3.5 Q4 6.5 7.5 9.5 Z" fill="#e7d6ad" />
      <path d="M2.5 11 H13.5 L12 13.5 H4 Z" fill="#7a4a22" />
    </g>
  </svg>
)
