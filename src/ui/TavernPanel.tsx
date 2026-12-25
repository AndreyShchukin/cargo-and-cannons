import { RUMOUR_GAIN, RUMOUR_PRICE } from '../data/secrecy.ts'
import { daysToRumour } from '../engine/secrecy.ts'
import { secrecyNow, taleBar } from '../state/secrecy.ts'
import { TALES } from './island/secrecyText.ts'
import type { ConvoyActions } from './ConvoyPanel.tsx'
import { SHORTAGE_NAMES, eventEffect, shortagesNow } from '../engine/towns.ts'
import { useState } from 'react'
import { OFFICER_ROLES, type OfficerRole } from '../data/crew.ts'
import { GOODS } from '../data/goods.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  officersAboard,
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
import { settlerCount } from '../engine/settlers.ts'
import { SETTLER_KINDS } from '../data/village.ts'
import { settlersHere } from '../state/village.ts'
import { freeHoldSpace } from '../engine/trade.ts'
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
import type { StewardActions } from './StewardSection.tsx'
import { guestsAt } from './hiring/guests.ts'
import { HireTalk } from './hiring/HireTalk.tsx'
import { HiringTable } from './hiring/HiringTable.tsx'
import { SailorsMuster } from './hiring/SailorsMuster.tsx'
import type { Post } from './people/cast.ts'
import { TavernScene } from './TavernScene.tsx'
import { DiverCard } from './galleon/DiverCard.tsx'
import { PilotCard } from './treasure/PilotCard.tsx'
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
  /** Whom the player talks to at the hiring table, if anyone. */
  talkingTo: Post | undefined
  onTalk: (post: Post | undefined) => void
  onHearRumour: (about: PortId) => void
  onPayPilot: () => void
  onPayDiver: () => void
  onTellTale: () => void
  onBoardPassengers: (id: string) => void
  onBoardSettlers: () => void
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
        <SailorsMuster
          game={game}
          portId={portId}
          onHire={props.crewActions.hireSailors}
          onDismiss={props.crewActions.dismissSailors}
        />
      )}
      {corner === 'bar' && (
        <TavernBar
          game={game}
          portId={portId}
          onHear={props.onHearRumour}
          onPayPilot={props.onPayPilot}
          onPayDiver={props.onPayDiver}
          onTellTale={props.onTellTale}
        />
      )}
      {corner === 'board' && (
        <>
          <SettlersCard game={game} onBoard={props.onBoardSettlers} />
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
      {corner === 'hire' && <HiringCorner {...props} />}
    </section>
  )
}

/** The hiring table, or the talk with the person the player walked up to. */
const HiringCorner = ({
  game,
  portId,
  talkingTo,
  onTalk,
  crewActions,
  stewardActions,
  convoyActions,
}: TavernPanelProps) => {
  const guests = guestsAt(game, portId)
  const guest = guests.find(({ post }) => post === talkingTo)
  if (!guest) return <HiringTable game={game} portId={portId} guests={guests} onTalk={onTalk} />
  const hire = () => {
    if (guest.post === 'steward') stewardActions.hire()
    else if (guest.post === 'captain') convoyActions.hire()
    else crewActions.hireOfficer(guest.post)
    onTalk(undefined)
  }
  return (
    <HireTalk
      key={guest.post}
      guest={guest}
      portId={portId}
      gold={game.player.gold}
      onHire={hire}
      onLeave={() => onTalk(undefined)}
    />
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
        {settlersHere(game) && ' Там само сидять люди з клунками: вони шукають новий дім.'}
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
  onPayPilot: () => void
  onPayDiver: () => void
  onTellTale: () => void
}

/** Talk at the counter, and foreign sailors to treat for their home prices. */
export const TavernBar = ({ game, portId, onHear, onPayPilot, onPayDiver, onTellTale }: BarProps) => (
  <>
    <PilotCard game={game} onPay={onPayPilot} />
    <DiverCard game={game} onPay={onPayDiver} />
    <TaleCard game={game} onTell={onTellTale} />
    <KrakenFame game={game} />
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

/** A false tale about the island: once the small town has a secret to keep. */
const TaleCard = ({ game, onTell }: { game: GameState; onTell: () => void }) => {
  const secrecy = secrecyNow(game)
  if (!secrecy) return null
  const bar = taleBar(game)
  const { rumourOn } = secrecy
  const isJustTold = rumourOn === game.day
  return (
    <article className={CARD}>
      <h3 className="font-serif text-lg font-semibold text-stone-900">Чутка про острів</h3>
      <p className="font-serif text-stone-700 italic">{TALES[game.day % TALES.length]}</p>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-stone-600">
          {isJustTold
            ? 'За столами вже сперечаються, де саме льоди. Тепер шукатимуть там.'
            : bar === 'legend'
              ? 'Про острів ніхто й не говорить. Нехай так і буде.'
              : bar === 'too-soon'
                ? `Попередню ще переказують. Нова піде за ${formatDays(daysToRumour(secrecy, game.day))}.`
                : `Пригости всіх і пошли цікавих не туди. Таємниця зросте на ${RUMOUR_GAIN}, зараз ${secrecy.level}.`}
        </p>
        {(bar === undefined || bar === 'no-gold') && (
          <button
            type="button"
            onClick={onTell}
            disabled={bar !== undefined}
            className={`${SMALL_BUTTON} min-h-11 shrink-0 whitespace-nowrap`}
          >
            Пустити за {RUMOUR_PRICE}
          </button>
        )}
      </div>
    </article>
  )
}

const KRAKEN_TALES = [
  '«Тихо, це ж капітан, що поклав Кракена! Місце біля вогню!»',
  '«Кажуть, друге око звіра лежить у капітанській каюті й світиться вночі.»',
  '«Онуки не повірять, що я сидів за сусіднім столом із тим, хто вбив Кракена.»',
] as const

/** The room knows who has walked in, once the captain has slain the Kraken. */
const KrakenFame = ({ game }: { game: GameState }) =>
  game.career.krakens ? (
    <p className="font-serif text-stone-700 italic">
      Шепочуться за столами: {KRAKEN_TALES[game.day % KRAKEN_TALES.length]}
    </p>
  ) : null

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

/** People with nowhere to go, who would sail to the island: only once a village stands there. */
const SettlersCard = ({ game, onBoard }: { game: GameState; onBoard: () => void }) => {
  const village = game.island?.village
  if (!village) return null
  const group = settlersHere(game)
  const aboard = settlerCount(game.player.settlers)
  const space = freeHoldSpace(game.player)
  if (!group && aboard === 0) return null
  return (
    <article className={CARD}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Шукають новий дім</h3>
        <p className="text-xs text-stone-500">Кожен займає 1 місце в трюмі</p>
      </header>
      {group && (
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm">
            <b className="block text-stone-900">{SETTLER_KINDS[group.kind]}</b>
            <span className="text-stone-600">
              {group.count} ос., до міста «{village.name}»
            </span>
          </p>
          <button
            type="button"
            onClick={onBoard}
            disabled={group.count > space}
            className={`${SMALL_BUTTON} min-h-11`}
          >
            {group.count > space ? 'Нема місця' : 'Покликати'}
          </button>
        </div>
      )}
      <p className="text-xs text-stone-500">
        {aboard > 0 && `На борту вже ${aboard}. `}
        Грошей вони не мають, зате вміють працювати. Зійдуть на берег, щойно висадишся на острові.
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
