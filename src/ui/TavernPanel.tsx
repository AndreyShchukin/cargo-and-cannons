import { TavernConvoyCaptain, type ConvoyActions } from './ConvoyPanel.tsx'
import { SHORTAGE_NAMES, shortagesNow } from '../engine/towns.ts'
import type { ReactNode } from 'react'
import { OFFICERS, type OfficerRole } from '../data/crew.ts'
import { GOODS } from '../data/goods.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  dailyWages,
  maxHirable,
  officerAdvance,
  officerInTavern,
  sailorsLeft,
  type Officer,
} from '../engine/crew.ts'
import { PORT_FROM, PORT_IDS, PORTS, type PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import { passengersIn, type Passage } from '../engine/passengers.ts'
import { MAX_ERRANDS, wasTaken, type Errand } from '../engine/errands.ts'
import { NPCS } from '../data/fleet.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { distanceBetween } from '../engine/travel.ts'
import { isHostile } from '../engine/reputation.ts'
import { errandHere, sailorPriceFor } from '../state/game.ts'
import { errandName } from './useGame.ts'
import { freeHoldSpace } from '../engine/trade.ts'
import { RUMOUR_PRICE, sailorsIn, tradeTips, type TradeTip } from '../engine/rumours.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDays, formatPeople, formatPercent, formatPrice } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { TavernSteward, type StewardActions } from './StewardSection.tsx'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

/** What the player can do about the crew in a tavern. */
export type CrewActions = {
  hireSailors: (quantity: number) => void
  dismissSailors: (quantity: number) => void
  hireOfficer: () => void
  dismissOfficer: (role: OfficerRole) => void
}

type TavernPanelProps = {
  game: GameState
  portId: PortId
  onHearRumour: (about: PortId) => void
  onBoardPassengers: (id: string) => void
  onTakeErrand: (id: string) => void
  onSupplyErrand: (id: string) => void
  crewActions: CrewActions
  stewardActions: StewardActions
  convoyActions: ConvoyActions
}

/** Foreign sailors at their tables: buy them a round and hear what goods cost back home. */
export const TavernPanel = ({
  game,
  portId,
  onHearRumour,
  onBoardPassengers,
  onTakeErrand,
  onSupplyErrand,
  crewActions,
  stewardActions,
  convoyActions,
}: TavernPanelProps) => (
  <section className="flex flex-col gap-3 font-sans">
    <p className="font-serif text-stone-700 italic">
      У задимленій залі гамір, пахне вином і смолою. Тут наймають матросів, а за столами сидять
      моряки з інших портів: пригости їх, і вони розкажуть, почому там товари.
    </p>
    <TownGossip game={game} />
    <CrewCard game={game} portId={portId} actions={crewActions} />
    <TavernConvoyCaptain game={game} portId={portId} onHire={convoyActions.hire} />
    <TavernSteward game={game} portId={portId} onHire={stewardActions.hire} />
    <MagistrateCard game={game} portId={portId} onTake={onTakeErrand} onSupply={onSupplyErrand} />
    <PassengersCard game={game} portId={portId} onBoard={onBoardPassengers} />
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {sailorsIn(portId, game.day).map((about) => (
        <SailorTable
          key={about}
          game={game}
          portId={portId}
          about={about}
          onHear={() => onHearRumour(about)}
        />
      ))}
    </div>
    <p className="text-xs text-stone-500">
      Щодня за столами інші моряки. Почуті ціни записуються і показуються на мапі, як після власного
      візиту.
    </p>
  </section>
)

/** Free talk at the bar: where a shortage is on, so goods fetch a high price there. */
const TownGossip = ({ game }: { game: GameState }) => {
  const now = shortagesNow(game.towns, game.day)
  if (now.length === 0) return null
  return (
    <div className="rounded border border-amber-900/30 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
      <p className="font-serif italic">Біля шинквасу говорять:</p>
      <ul className="mt-0.5 list-disc pl-5">
        {now.map(({ portId, shortage }) => (
          <li key={portId}>
            {PORTS[portId].name}: {SHORTAGE_NAMES[shortage.cause]}, бракує{' '}
            {GOODS[shortage.good].name.toLowerCase()} ще {formatDays(shortage.until - game.day)}
          </li>
        ))}
      </ul>
    </div>
  )
}

type SailorTableProps = {
  game: GameState
  portId: PortId
  about: PortId
  onHear: () => void
}

const SailorTable = ({ game, portId, about, onHear }: SailorTableProps) => {
  const sighting = game.seenMarkets[about]
  const isFresh = sighting?.day === game.day
  const canAfford = game.player.gold >= RUMOUR_PRICE
  return (
    <article className="flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <header className="flex items-center gap-3">
        <svg viewBox="-14 -14 28 28" className="h-10 w-10 shrink-0" aria-hidden="true">
          <CoatOfArms stateId={PORT_STATE[about]} x={0} y={0} size={24} />
        </svg>
        <div className="min-w-0">
          <h3 className="truncate font-serif text-lg font-semibold text-stone-900">
            Моряки {PORT_FROM[about]}
          </h3>
          <p className="truncate text-xs text-stone-500">{knownSince(game.day, sighting?.day)}</p>
        </div>
      </header>
      {isFresh && sighting ? (
        <Tips
          about={about}
          toThere={tradeTips(game.market[portId], sighting.stocks)}
          fromThere={tradeTips(sighting.stocks, game.market[portId], 2)}
        />
      ) : (
        <button
          type="button"
          onClick={onHear}
          disabled={!canAfford}
          className={`inline-flex items-center justify-center gap-2 whitespace-nowrap ${SEAL_BUTTON}`}
        >
          Пригостити й розпитати
          <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
            <Coin className="h-4 w-4" />
            {RUMOUR_PRICE}
          </span>
        </button>
      )}
    </article>
  )
}

const knownSince = (today: number, day: number | undefined): string => {
  if (day === undefined) return 'Ціни там тобі ще невідомі'
  const daysAgo = today - day
  return daysAgo === 0
    ? 'Почув ціни сьогодні'
    : `Ціни відомі з дня ${day}, ${formatDays(daysAgo)} тому`
}

type TipsProps = { about: PortId; toThere: TradeTip[]; fromThere: TradeTip[] }

const Tips = ({ about, toThere, fromThere }: TipsProps) => (
  <div className="flex flex-col gap-2 text-sm">
    <TipList
      title={`Що везти туди (${PORTS[about].name})`}
      tips={toThere}
      empty="Звідси туди нічого везти з вигодою."
    />
    <TipList
      title="Що везти звідти сюди"
      tips={fromThere}
      empty="Звідти сюди нічого везти з вигодою."
    />
  </div>
)

type TipListProps = { title: string; tips: TradeTip[]; empty: string }

const TipList = ({ title, tips, empty }: TipListProps) => (
  <div>
    <h4 className="mb-1 text-xs tracking-wide text-stone-500 uppercase">{title}</h4>
    {tips.length === 0 ? (
      <p className="text-stone-500 italic">{empty}</p>
    ) : (
      <ul className="flex flex-col gap-1">
        {tips.map((tip) => (
          <li key={tip.goodId} className="flex items-center gap-2">
            <GoodIcon goodId={tip.goodId} className="h-6 w-6 shrink-0" />
            <span className="truncate font-semibold text-stone-900">{GOODS[tip.goodId].name}</span>
            <span className="ml-auto shrink-0 text-stone-600 tabular-nums">
              {formatPrice(tip.buyAt)} → {formatPrice(tip.sellAt)}
            </span>
            <span className={`w-14 shrink-0 text-right font-bold tabular-nums ${GAIN_TEXT}`}>
              {formatPercent(tip.margin)}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
)

const CARD = 'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'

const SMALL_BUTTON = `inline-flex h-9 min-w-9 items-center justify-center gap-1 whitespace-nowrap ${INK_BUTTON}`

type CrewCardProps = { game: GameState; portId: PortId; actions: CrewActions }

/** Hands aboard and in the tavern, the officers, and the daily wages. */
const CrewCard = ({ game, portId, actions }: CrewCardProps) => {
  const { crew, ship, player, day } = game
  const { min, max } = SHIP_TYPES[ship.type].crew
  const left = sailorsLeft(crew, portId, day)
  const hirable = maxHirable(player, crew, ship.type, portId, day)
  const isShort = crew.sailors < min
  const candidate = officerInTavern(portId, day)
  return (
    <article className={CARD}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Команда</h3>
        <p className="text-xs text-stone-500">
          Платня {formatAmount(dailyWages(crew))} дукатів на день
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="w-16 shrink-0 text-stone-500">Матроси</span>
        <button
          type="button"
          onClick={() => actions.dismissSailors(1)}
          disabled={crew.sailors === 0}
          aria-label="Списати матроса на берег"
          className={SMALL_BUTTON}
        >
          −
        </button>
        <span
          className={`min-w-16 px-1 text-center font-semibold whitespace-nowrap tabular-nums ${isShort ? LOSS_TEXT : ''}`}
        >
          {crew.sailors}/{max}
        </span>
        <button
          type="button"
          onClick={() => actions.hireSailors(1)}
          disabled={hirable < 1}
          aria-label={`Найняти матроса за ${sailorPriceFor(game)}`}
          className={SMALL_BUTTON}
        >
          +
        </button>
        <span className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-stone-500">
          по <Coin className="h-3.5 w-3.5" />
          {sailorPriceFor(game)}
        </span>
        {isShort && hirable > 0 && (
          <button
            type="button"
            onClick={() => actions.hireSailors(Math.min(hirable, min - crew.sailors))}
            className={SMALL_BUTTON}
          >
            До {Math.min(min, crew.sailors + hirable)}
          </button>
        )}
      </div>
      <p className="text-xs text-stone-500">
        {isShort
          ? `Потрібно щонайменше ${min}, інакше корабель не вийде з порту. `
          : `Мінімум для корабля ${min}. `}
        Охочих у таверні сьогодні: {left}.
      </p>
      <ul className="flex flex-col gap-2 empty:hidden">
        {candidate && !crew[candidate.role] && (
          <OfficerRow
            officer={candidate}
            isCandidate
            action={
              <button
                type="button"
                onClick={actions.hireOfficer}
                disabled={player.gold < officerAdvance(candidate.role)}
                className={SMALL_BUTTON}
              >
                Найняти
                <span className="inline-flex items-center gap-0.5 text-xs opacity-80">
                  <Coin className="h-3.5 w-3.5" />
                  {officerAdvance(candidate.role)}
                </span>
              </button>
            }
          />
        )}
      </ul>
      {(!candidate || crew[candidate.role]) && (
        <p className="text-xs text-stone-500 italic">
          Штурманів і купців, що шукають корабель, сьогодні тут немає. Завтра можуть з’явитися.
        </p>
      )}
      <p className="text-xs text-stone-500">
        Усіх найнятих видно у верхньому меню: натисни на фігурку матроса.
      </p>
    </article>
  )
}

type OfficerRowProps = { officer: Officer; isCandidate?: boolean; action: ReactNode }

const OfficerRow = ({ officer, isCandidate = false, action }: OfficerRowProps) => {
  const spec = OFFICERS[officer.role]
  return (
    <li className="flex items-center gap-3 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      <OfficerIcon role={officer.role} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold text-stone-900">{spec.title}</span>{' '}
          <span className="text-stone-600">{officer.name}</span>
        </p>
        <p className="text-xs text-stone-500">
          {isCandidate ? 'Шукає корабель. ' : ''}
          {spec.effect}. {spec.wage} дукатів на день.
        </p>
      </div>
      {action}
    </li>
  )
}

/** A compass for the navigator, scales for the merchant, in walnut ink. */
const OfficerIcon = ({ role }: { role: OfficerRole }) => (
  <svg viewBox="-12 -12 24 24" className="h-9 w-9 shrink-0" aria-hidden="true">
    <circle r="11" fill="#efe1bd" stroke="#5a3a1c" strokeWidth="1" />
    {role === 'navigator' ? (
      <g stroke="#5a3a1c" strokeWidth="1" fill="none">
        <circle r="7" />
        <path d="M0 -8 L2 0 L0 8 L-2 0 Z" fill="#5a3a1c" />
        <path d="M-8 0 L0 -2 L8 0 L0 2 Z" fill="#a0784a" stroke="none" />
      </g>
    ) : (
      <g stroke="#5a3a1c" strokeWidth="1" fill="none" strokeLinecap="round">
        <path d="M0 -7 V7 M-5 7 H5 M-7 -4 H7" />
        <path d="M-7 -4 L-9 2 H-5 Z M7 -4 L5 2 H9 Z" fill="#a0784a" />
      </g>
    )}
  </svg>
)

type PassengersCardProps = { game: GameState; portId: PortId; onBoard: (id: string) => void }

/** Travellers who want a passage from here, and those already aboard. */
const PassengersCard = ({ game, portId, onBoard }: PassengersCardProps) => {
  const aboard = game.player.passengers ?? []
  const offers = passengersIn(portId, game.day).filter(
    (offer) => !aboard.some((each) => each.id === offer.id),
  )
  const space = freeHoldSpace(game.player)
  return (
    <article className={CARD}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Пасажири</h3>
        <p className="text-xs text-stone-500">Кожен займає 1 місце в трюмі</p>
      </header>
      {aboard.length > 0 && (
        <ul className="flex flex-col gap-2">
          {aboard.map((passage) => (
            <PassageRow key={passage.id} passage={passage} day={game.day} isAboard />
          ))}
        </ul>
      )}
      {offers.length === 0 ? (
        <p className="text-xs text-stone-500 italic">
          Сьогодні ніхто більше не шукає корабель. Завтра прийдуть інші.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {offers.map((passage) => (
            <PassageRow
              key={passage.id}
              passage={passage}
              day={game.day}
              action={
                <button
                  type="button"
                  onClick={() => onBoard(passage.id)}
                  disabled={passage.count > space}
                  className={SMALL_BUTTON}
                >
                  Взяти
                </button>
              }
            />
          ))}
        </ul>
      )}
      <p className="text-xs text-stone-500">
        Платять, коли зійдуть у своєму порту. За кожен день запізнення на десяту частину менше.
      </p>
    </article>
  )
}

type PassageRowProps = { passage: Passage; day: number; isAboard?: boolean; action?: ReactNode }

const PassageRow = ({ passage, day, isAboard = false, action }: PassageRowProps) => {
  const daysLeft = passage.dueDay - day
  const isLate = daysLeft < 0
  return (
    <li className="flex items-center gap-3 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      <svg viewBox="-14 -14 28 28" className="h-9 w-9 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={PORT_STATE[passage.to]} x={0} y={0} size={24} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-stone-900">{PORTS[passage.to].name}</p>
        <p className={`truncate text-xs ${isLate ? LOSS_TEXT : 'text-stone-500'}`}>
          {formatPeople(passage.count)}
          {isAboard ? ', на борту' : ''} ·{' '}
          {isLate ? `запізнення ${formatDays(-daysLeft)}` : formatDays(daysLeft)}
        </p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-stone-800 tabular-nums">
        <Coin className="h-4 w-4" />
        {formatAmount(passage.fare)}
      </span>
      {action}
    </li>
  )
}

type MagistrateCardProps = {
  game: GameState
  portId: PortId
  onTake: (id: string) => void
  onSupply: (id: string) => void
}

/** The magistrate's man with today's errand, and the errands the player carries. */
const MagistrateCard = ({ game, portId, onTake, onSupply }: MagistrateCardProps) => {
  const taken = game.player.errands ?? []
  const offer = errandHere(game, portId)
  const isOfferOpen = offer && !wasTaken(game.player, offer.id)
  const isDistrusted = isHostile(game.reputation, PORT_STATE[portId])
  const isFull = taken.length >= MAX_ERRANDS
  return (
    <article className={CARD}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Посланець магістрату</h3>
        <p className="text-xs text-stone-500">
          Доручень {taken.length}/{MAX_ERRANDS}
        </p>
      </header>
      {taken.length > 0 && (
        <ul className="flex flex-col gap-2">
          {taken.map((errand) => (
            <ErrandRow
              key={errand.id}
              errand={errand}
              day={game.day}
              isTaken
              action={
                errand.kind === 'supply' && errand.from === portId ? (
                  <button
                    type="button"
                    onClick={() => onSupply(errand.id)}
                    disabled={
                      !errand.voyaged ||
                      game.player.cargo[errand.goodId].quantity < errand.quantity
                    }
                    title={errand.voyaged ? undefined : 'Спершу привези товар з рейсу'}
                    className={SMALL_BUTTON}
                  >
                    Здати
                  </button>
                ) : undefined
              }
            />
          ))}
        </ul>
      )}
      {isDistrusted ? (
        <p className="text-sm text-stone-600 italic">
          Посланець і дивитися на тебе не хоче: влада цієї країни тобі не довіряє.
        </p>
      ) : isOfferOpen ? (
        <ul className="flex flex-col gap-2">
          <ErrandRow
            errand={offer}
            day={game.day}
            action={
              <button
                type="button"
                onClick={() => onTake(offer.id)}
                disabled={isFull}
                className={SMALL_BUTTON}
              >
                Взяти
              </button>
            }
          />
        </ul>
      ) : (
        <p className="text-xs text-stone-500 italic">
          Сьогодні доручень більше немає. Завтра посланець прийде знову.
        </p>
      )}
      <p className="text-xs text-stone-500">
        Виконаєш, і репутація в країні зросте. Не встигнеш, і вона впаде на 10, а за недовезений
        казенний вантаж доведеться заплатити.
      </p>
    </article>
  )
}

/** The port closest to a point at sea, to tell the player where a pirate cruises. */
const nearestPort = (at: GeoPoint): PortId =>
  PORT_IDS.reduce((best, each) =>
    distanceBetween(PORT_POSITIONS[each], at) < distanceBetween(PORT_POSITIONS[best], at)
      ? each
      : best,
  )

/** What an errand asks for, in a few words. */
const errandTask = (errand: Errand, isTaken: boolean): string => {
  switch (errand.kind) {
    case 'dispatch':
      return 'Лист, місця не займає'
    case 'hunt': {
      const { name, station } = NPCS[errand.target]
      const type = name.replace(/\s*«.*$/, '')
      const near = PORT_FROM[nearestPort(station.centre)].replace(/^зі? /, '')
      return `${type.charAt(0).toUpperCase()}${type.slice(1)}, розбити біля ${near}`
    }
    case 'cargo':
      return `${GOODS[errand.goodId].name}, ${errand.quantity} од.${isTaken ? '' : `, застава ${formatAmount(errand.value)}`}`
    case 'supply':
      return isTaken && !errand.voyaged
        ? `Привезти ${errand.quantity} од. з рейсу`
        : `Привезти ${errand.quantity} од.`
  }
}

type ErrandRowProps = { errand: Errand; day: number; isTaken?: boolean; action?: ReactNode }

const ErrandRow = ({ errand, day, isTaken = false, action }: ErrandRowProps) => {
  const daysLeft = errand.dueDay - day
  const name = errandName(errand)
  return (
    <li className="flex items-center gap-3 rounded border border-amber-900/20 bg-[#f4e9cc]/60 p-2">
      <svg viewBox="-14 -14 28 28" className="h-9 w-9 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={PORT_STATE[errand.from]} x={0} y={0} size={24} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-balance text-stone-900">
          {name.charAt(0).toUpperCase() + name.slice(1)}
        </p>
        <p className="text-xs text-stone-500">
          {errandTask(errand, isTaken)} · {formatDays(daysLeft)}
        </p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-stone-800 tabular-nums">
        <Coin className="h-4 w-4" />
        {formatAmount(errand.reward)}
      </span>
      {action}
    </li>
  )
}
