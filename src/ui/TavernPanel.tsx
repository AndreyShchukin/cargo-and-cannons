import { TavernConvoyCaptain, type ConvoyActions } from './ConvoyPanel.tsx'
import { SHORTAGE_NAMES, eventEffect, shortagesNow } from '../engine/towns.ts'
import { useState, type ReactNode } from 'react'
import { OFFICER_ROLES, OFFICERS, type OfficerRole } from '../data/crew.ts'
import { GOODS } from '../data/goods.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  dailyWages,
  maxHirable,
  officerAdvance,
  officersAboard,
  officersInTavern,
  sailorsLeft,
  type Officer,
} from '../engine/crew.ts'
import { PORT_FROM, PORTS, type PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import { passengersIn } from '../engine/passengers.ts'
import { CONTRACT_MIN_HOLD, MAX_ERRANDS, wasTaken, type Errand } from '../engine/errands.ts'
import { isHostile } from '../engine/reputation.ts'
import {
  contractHere,
  errandHere,
  rumourPriceFor,
  sailorPriceFor,
  termsIn,
} from '../state/game.ts'
import { ErrandRow, PassageRow } from './ContractRows.tsx'
import { freeHoldSpace } from '../engine/trade.ts'
import { wageFactorOf } from '../engine/career.ts'
import { pirateGossip } from './map/captainText.ts'
import { PORT_POSITIONS } from '../data/map.ts'
import { sailorsIn, tradeTips, type TradeTip } from '../engine/rumours.ts'
import type { GameState } from '../state/game.ts'
import { tavernVoyage } from '../state/tavern.ts'
import {
  formatAmount,
  formatDays,
  formatDucats,
  formatPercent,
  formatPrice,
  formatSignedDucats,
} from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { TavernSteward, type StewardActions } from './StewardSection.tsx'
import { OFFICER_ICON } from './officerIcons.ts'
import { TeamNote } from './TeamNote.tsx'
import { TavernScene } from './TavernScene.tsx'
import { GameCorner, type TavernGameActions } from './tavernGame/GameCorner.tsx'
import { cornerLabels, cornersIn, TAVERN_LOOKS, type CornerId } from './tavernLooks.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

/** What the player can do about the crew in a tavern. */
export type CrewActions = {
  hireSailors: (quantity: number) => void
  dismissSailors: (quantity: number) => void
  hireOfficer: (role: OfficerRole) => void
  dismissOfficer: (role: OfficerRole) => void
}

type TavernPanelProps = {
  game: GameState
  portId: PortId
  /** The corner of the hall the player stands at; left out while looking over the whole hall. */
  corner: CornerId | undefined
  onCorner: (corner: CornerId) => void
  onHearRumour: (about: PortId) => void
  onBoardPassengers: (id: string) => void
  onTakeErrand: (id: string) => void
  onSupplyErrand: (id: string) => void
  crewActions: CrewActions
  stewardActions: StewardActions
  convoyActions: ConvoyActions
  gameActions: TavernGameActions
}

/** The tavern: first the painted hall, then the corner the player walks up to. */
export const TavernPanel = (props: TavernPanelProps) => {
  const { game, portId, corner } = props
  if (!corner) return <Hall game={game} portId={portId} onPick={props.onCorner} />
  return (
    <section className="flex flex-col gap-3 font-sans">
      {corner === 'tables' && (
        <SailorsCard game={game} portId={portId} actions={props.crewActions} />
      )}
      {corner === 'bar' && <TavernBar game={game} portId={portId} onHear={props.onHearRumour} />}
      {corner === 'board' && (
        <>
          <MagistrateCard
            game={game}
            portId={portId}
            onTake={props.onTakeErrand}
            onSupply={props.onSupplyErrand}
          />
          <PassengersCard game={game} portId={portId} onBoard={props.onBoardPassengers} />
        </>
      )}
      {corner === 'game' && <GameCorner game={game} actions={props.gameActions} />}
      {corner === 'hire' && (
        <>
          <OfficerCard game={game} portId={portId} onHire={props.crewActions.hireOfficer} />
          <TavernConvoyCaptain game={game} portId={portId} onHire={props.convoyActions.hire} />
          <TavernSteward game={game} portId={portId} onHire={props.stewardActions.hire} />
          <p className="text-xs text-stone-500">
            Усіх найнятих видно у верхньому меню: натисни на фігурку матроса.
          </p>
        </>
      )}
    </section>
  )
}

/** Crew, officers and errands at a glance, for the tavern's title bar. */
export const TavernStats = ({ game }: { game: GameState }) => {
  const { crew, ship } = game
  return (
    <p className="ml-auto hidden shrink-0 items-center gap-4 font-sans text-sm whitespace-nowrap text-stone-600 tabular-nums md:flex">
      <span>
        Команда{' '}
        <b className="text-stone-900">
          {crew.sailors} / {SHIP_TYPES[ship.type].crew.max}
        </b>
      </span>
      <span>
        Помічники{' '}
        <b className="text-stone-900">
          {officersAboard(crew).length} / {OFFICER_ROLES.length}
        </b>
      </span>
      <span>
        Доручення{' '}
        <b className="text-stone-900">
          {(game.player.errands ?? []).length} / {MAX_ERRANDS}
        </b>
      </span>
    </p>
  )
}

const hintFor = (corner: CornerId, portId: PortId, sailorPrice: string): string => {
  const look = TAVERN_LOOKS[portId]
  switch (corner) {
    case 'tables':
      return `Моряки п’ють і грають. Хто без корабля, піде до тебе в команду: ${sailorPrice} дукатів за матроса.`
    case 'board':
      return 'Посланець магістрату приносить доручення: що привезти, куди й за яку плату. Тут же шукають корабель пасажири.'
    case 'bar':
      return `Біля ${look.bar === 'Шинквас' ? 'шинквасу' : 'очагу'} говорять, де чого бракує. Пригости моряків з інших портів ${look.treat}, і вони розкажуть ціни.`
    case 'hire':
      return 'Помічники капітана, управителі й капітани для конвою шукають роботу.'
    case 'game':
      return 'За цим столом грають на гроші. Сідай навпроти моряка: перша партія безплатна.'
  }
}

type HallProps = {
  game: GameState
  portId: PortId
  onPick: (corner: CornerId) => void
}

/** The painted hall; on narrow screens the same corners also come as a plain list below it. */
const Hall = ({ game, portId, onPick }: HallProps) => {
  const [pointed, setPointed] = useState<CornerId | undefined>(undefined)
  const labels = cornerLabels(portId)
  const sailorPrice = formatPrice(sailorPriceFor(game))
  return (
    <section className="flex flex-col gap-2">
      {/* On a phone held sideways the whole hall stays in view, with its corners listed beside it. */}
      <div className="flex flex-col gap-2 short:flex-row short:items-start">
        <div className="mx-auto w-full max-w-[calc((100dvh-1.5rem)*2)] shrink-0 overflow-hidden rounded border-2 border-amber-900/50 shadow-inner short:mx-0 short:max-w-[calc((100dvh-13rem)*2)]">
          <TavernScene portId={portId} labels={labels} onPick={onPick} onPoint={setPointed} />
        </div>
        <CornerList corners={cornersIn(portId)} labels={labels} onPick={onPick} />
      </div>
      <div className="hidden items-baseline justify-between gap-4 sm:flex short:hidden!">
        <p className="min-h-5 text-sm text-stone-700 italic">
          {pointed
            ? hintFor(pointed, portId, sailorPrice)
            : 'Обери, куди підійти: клацни на місце в залі.'}
        </p>
        <p className="shrink-0 font-sans text-xs whitespace-nowrap text-stone-500">
          Матрос — {sailorPrice} дукатів · пригостити моряків — {rumourPriceFor(game)} дукатів
        </p>
      </div>
      <p className="rounded border border-amber-900/25 bg-[#e8d9b4] px-3 py-2 text-[15px] leading-snug text-stone-700 italic">
        У задимленій залі гамір, пахне {TAVERN_LOOKS[portId].smell}. За столами моряки з інших
        портів, біля дошки чекає посланець магістрату.
      </p>
    </section>
  )
}

type CornerListProps = {
  corners: readonly CornerId[]
  labels: Record<CornerId, string>
  onPick: (corner: CornerId) => void
}

/** The corners as plain buttons, for screens where the picture is too small to read its ribbons. */
const CornerList = ({ corners, labels, onPick }: CornerListProps) => (
  <ul className="flex min-w-0 flex-1 flex-col gap-1.5 font-sans sm:hidden short:flex! short:gap-1">
    {corners.map((corner) => (
      <li key={corner}>
        <button
          type="button"
          onClick={() => onPick(corner)}
          className="flex min-h-12 short:min-h-8 short:py-0.5 short:text-sm w-full items-center gap-3 rounded border border-amber-900/40 bg-[#efe1bd] px-3 py-1.5 text-left shadow-sm active:scale-[0.98]"
        >
          <span className="truncate font-semibold text-stone-900">{labels[corner]}</span>
          <span className="ml-auto shrink-0 text-xs text-stone-500 italic">›</span>
        </button>
      </li>
    ))}
  </ul>
)

type BarProps = {
  game: GameState
  portId: PortId
  onHear: (about: PortId) => void
}

/** Talk at the counter, and foreign sailors to treat for their home prices. */
export const TavernBar = ({ game, portId, onHear }: BarProps) => (
  <>
    <TownGossip game={game} />
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {sailorsIn(portId, game.day).map((about) => (
        <SailorTable
          key={about}
          game={game}
          portId={portId}
          about={about}
          onHear={() => onHear(about)}
        />
      ))}
    </div>
    <p className="text-xs text-stone-500">
      Щодня тут інші моряки. Почуті ціни записуються і показуються на мапі, як після власного
      візиту.
    </p>
  </>
)

/** Free talk at the bar: where a shortage or a glut is on, so a good fetches a high or low price there. */
const TownGossip = ({ game }: { game: GameState }) => {
  const now = shortagesNow(game.towns, game.day)
  if (now.length === 0)
    return (
      <p className="font-serif text-stone-600 italic">
        Сьогодні ніхто не чув, щоб у якомусь місті чогось бракувало чи було задосить.
      </p>
    )
  return (
    <div className="rounded border border-amber-900/30 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
      <p className="font-serif italic">Говорять, що:</p>
      <ul className="mt-0.5 list-disc pl-5">
        {now.map(({ portId, shortage }) => (
          <li key={portId}>
            {PORTS[portId].name}: {SHORTAGE_NAMES[shortage.cause]},{' '}
            {eventEffect(shortage, GOODS[shortage.good].name)} ще{' '}
            {formatDays(shortage.until - game.day)}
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
  const canAfford = game.player.gold >= rumourPriceFor(game)
  const voyage = tavernVoyage(game, about)
  const gossip = pirateGossip(game.fleet, PORT_POSITIONS[about])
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
      {voyage && <OpeningPassage voyage={voyage} heard={isFresh} />}
      {isFresh && sighting ? (
        <Tips
          about={about}
          first={!!voyage?.first}
          toThere={tradeTips(
            { portId, stocks: game.market[portId], terms: termsIn(game, portId) },
            { portId: about, stocks: sighting.stocks, terms: termsIn(game, about) },
          )}
          fromThere={tradeTips(
            { portId: about, stocks: sighting.stocks, terms: termsIn(game, about) },
            { portId, stocks: game.market[portId], terms: termsIn(game, portId) },
            2,
          )}
        />
      ) : null}
      {isFresh && gossip && <p className="m-0 text-sm text-stone-700 italic">{gossip}</p>}
      {isFresh && sighting ? null : (
        <button
          type="button"
          onClick={onHear}
          disabled={!canAfford}
          className={`inline-flex items-center justify-center gap-2 whitespace-nowrap ${SEAL_BUTTON}`}
        >
          Пригостити й розпитати
          <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
            <Coin className="h-4 w-4" />
            {rumourPriceFor(game)}
          </span>
        </button>
      )}
    </article>
  )
}

type PassageProps = { voyage: NonNullable<ReturnType<typeof tavernVoyage>>; heard: boolean }

const OpeningPassage = ({ voyage, heard }: PassageProps) => {
  const { first, days, food, expenses, reserve, spareHands, tip } = voyage
  return (
    <div className="rounded border border-amber-900/25 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
      <p className="font-semibold text-stone-900">
        {first ? 'Перший рейс' : 'У дорозі'} · {formatDays(days)}
      </p>
      {Number.isFinite(food) && (
        <p className={food < days ? LOSS_TEXT : ''}>
          Провіанту на {formatDays(food)}
          {food < days && ' · не вистачить'}
        </p>
      )}
      <p className={spareHands < 0 ? LOSS_TEXT : ''}>
        {spareHands < 0
          ? `Бракує матросів: ${-spareHands}`
          : `Матросів понад мінімум: ${spareHands}`}
      </p>
      <p>Витрати в дорозі · {formatDucats(expenses)}</p>
      {first && heard && (
        <div className="mt-2 border-t border-amber-900/25 pt-2">
          {tip ? (
            <>
              <p className="flex items-center gap-2 font-semibold text-stone-900">
                <GoodIcon goodId={tip.goodId} className="h-6 w-6" />
                {GOODS[tip.goodId].name} × {formatAmount(tip.quantity)}
              </p>
              <p>
                Купівля {formatAmount(tip.cost)} → продаж {formatDucats(tip.revenue)}
              </p>
              <p className={`font-bold ${GAIN_TEXT}`}>
                Прогноз після витрат · {formatSignedDucats(tip.net)}
              </p>
              <p className="mt-1 text-xs">
                За сьогоднішніми цінами, з урахуванням частування. Залиш у запасі ще{' '}
                {formatDucats(reserve)}.
              </p>
            </>
          ) : (
            <p>За цих умов немає поради для прибуткового рейсу. Перевір трюм, запаси й команду.</p>
          )}
        </div>
      )}
    </div>
  )
}

const knownSince = (today: number, day: number | undefined): string => {
  if (day === undefined) return 'Ціни там тобі ще невідомі'
  const daysAgo = today - day
  return daysAgo === 0
    ? 'Почув ціни сьогодні'
    : `Ціни відомі з дня ${day}, ${formatDays(daysAgo)} тому`
}

type TipsProps = { about: PortId; first: boolean; toThere: TradeTip[]; fromThere: TradeTip[] }

const Tips = ({ about, first, toThere, fromThere }: TipsProps) => (
  <div className="flex flex-col gap-2 text-sm">
    {first ? (
      <details>
        <summary className="cursor-pointer">Порівняти ціни за одиницю</summary>
        <TipList title={PORTS[about].name} tips={toThere} empty="Вигідних цін немає." />
      </details>
    ) : (
      <TipList
        title={`Що везти туди (${PORTS[about].name})`}
        tips={toThere}
        empty="Звідси туди нічого везти з вигодою."
      />
    )}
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

type SailorsCardProps = {
  game: GameState
  portId: PortId
  actions: CrewActions
}

/** Hands aboard and those at the tables willing to sign on, and the daily wages. */
const SailorsCard = ({ game, portId, actions }: SailorsCardProps) => {
  const { crew, ship, player, day } = game
  const { min, max } = SHIP_TYPES[ship.type].crew
  const left = sailorsLeft(crew, portId, day)
  const hirable = maxHirable(player, crew, ship.type, portId, day)
  const isShort = crew.sailors < min
  return (
    <article className={CARD}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Команда</h3>
        <p className="text-xs text-stone-500">
          Платня {formatAmount(dailyWages(crew, wageFactorOf(game.career)))} дукатів на день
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
          aria-label={`Найняти матроса за ${formatPrice(sailorPriceFor(game))}`}
          className={SMALL_BUTTON}
        >
          +
        </button>
        <span className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-stone-500">
          по <Coin className="h-3.5 w-3.5" />
          {formatPrice(sailorPriceFor(game))}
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
    </article>
  )
}

type OfficerCardProps = { game: GameState; portId: PortId; onHire: (role: OfficerRole) => void }

/** The helpers looking for a ship in this tavern today, and how near the crew is to a full set. */
const OfficerCard = ({ game, portId, onHire }: OfficerCardProps) => {
  const { crew, player, day } = game
  const candidates = officersInTavern(portId, day).filter(({ role }) => !crew[role])
  return (
    <article className={CARD}>
      <h3 className="font-serif text-lg font-semibold text-stone-900">Помічники</h3>
      {candidates.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {candidates.map((candidate) => (
            <OfficerRow
              key={candidate.role}
              officer={candidate}
              isCandidate
              action={
                <button
                  type="button"
                  onClick={() => onHire(candidate.role)}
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
          ))}
        </ul>
      ) : (
        <p className="text-xs text-stone-500 italic">
          Нових помічників, що шукають корабель, сьогодні тут немає. Завтра можуть з’явитися.
        </p>
      )}
      <TeamNote crew={crew} />
    </article>
  )
}

type OfficerRowProps = {
  officer: Officer
  isCandidate?: boolean
  action: ReactNode
}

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

/** The helper's mark on a parchment disc. */
const OfficerIcon = ({ role }: { role: OfficerRole }) => {
  const Mark = OFFICER_ICON[role]
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#5a3a1c] bg-[#efe1bd]">
      <Mark className="h-5 w-5" />
    </span>
  )
}

type PassengersCardProps = {
  game: GameState
  portId: PortId
  onBoard: (id: string) => void
}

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

type MagistrateCardProps = {
  game: GameState
  portId: PortId
  onTake: (id: string) => void
  onSupply: (id: string) => void
}

/** Errands whose goods are handed in at this port's town hall. */
const isHandedInHere = (
  errand: Errand,
  portId: PortId,
): errand is Extract<Errand, { kind: 'supply' | 'contract' }> =>
  (errand.kind === 'supply' || errand.kind === 'contract') && errand.from === portId

const cargoOf = (game: GameState, errand: Extract<Errand, { goodId: unknown }>): number =>
  game.player.cargo[errand.goodId].quantity

/** The magistrate's man with today's errand, and the errands the player carries. */
const MagistrateCard = ({ game, portId, onTake, onSupply }: MagistrateCardProps) => {
  const taken = game.player.errands ?? []
  const offer = errandHere(game, portId)
  const isOfferOpen = offer && !wasTaken(game.player, offer.id)
  const contract = contractHere(game, portId)
  const isContractOpen = contract && !wasTaken(game.player, contract.id)
  const isShipTooSmall = game.player.holdCapacity < CONTRACT_MIN_HOLD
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
              action={
                isHandedInHere(errand, portId) ? (
                  <button
                    type="button"
                    onClick={() => onSupply(errand.id)}
                    disabled={!errand.voyaged || cargoOf(game, errand) < errand.quantity}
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
      {!isDistrusted && isContractOpen && (
        <ul className="flex flex-col gap-2">
          <ErrandRow
            errand={contract}
            day={game.day}
            action={
              <button
                type="button"
                onClick={() => onTake(contract.id)}
                disabled={isFull || isShipTooSmall}
                title={isShipTooSmall ? `Потрібен трюм від ${CONTRACT_MIN_HOLD}` : undefined}
                className={SMALL_BUTTON}
              >
                Взяти
              </button>
            }
          />
          <li className="text-xs text-stone-500">
            Великий підряд міста на тиждень: уся партія за сталою ціною, яка не падає при
            розвантаженні. Лише для кораблів із трюмом від {CONTRACT_MIN_HOLD}
            {isShipTooSmall ? ', а твій менший' : ''}.
          </li>
        </ul>
      )}
      <p className="text-xs text-stone-500">
        Виконаєш, і репутація в країні зросте. Не встигнеш, і вона впаде на 10, а за недовезений
        казенний вантаж доведеться заплатити.
      </p>
    </article>
  )
}
