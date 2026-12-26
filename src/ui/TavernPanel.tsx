import type { ConvoyActions } from './fleet/fleetActions.ts'
import { useState } from 'react'
import { OFFICER_ROLES, type OfficerRole } from '../data/crew.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  officersAboard,
  } from '../engine/crew.ts'
import type { PortId } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import { passengersIn } from '../engine/passengers.ts'
import { CONTRACT_MIN_HOLD, MAX_ERRANDS, wasTaken, type Errand } from '../engine/errands.ts'
import { isHostile } from '../engine/reputation.ts'
import {
  contractHere,
  errandHere,
  rumourPriceFor,
  sailorPriceFor,
} from '../state/game.ts'
import { ErrandRow, PassageRow } from './ContractRows.tsx'
import { settlerCount } from '../engine/settlers.ts'
import { SETTLER_KINDS } from '../data/village.ts'
import type { SaldanaAnswer } from '../data/saldana.ts'
import { isMeetingHere, saldanaNow } from '../state/saldana.ts'
import { settlersHere } from '../state/village.ts'
import { freeHoldSpace } from '../engine/trade.ts'
import type { GameState } from '../state/game.ts'
import { formatPrice } from './format.ts'
import type { StewardActions } from './StewardSection.tsx'
import { guestsAt } from './hiring/guests.ts'
import { HireTalk } from './hiring/HireTalk.tsx'
import { HiringTable } from './hiring/HiringTable.tsx'
import { SailorsMuster } from './hiring/SailorsMuster.tsx'
import type { Post } from './people/cast.ts'
import { barGuestsAt, bestAdvice, type BarGuestId } from './bar/barGuests.ts'
import { BarScene } from './bar/BarScene.tsx'
import { BarTalk } from './bar/BarTalk.tsx'
import { SaldanaTable } from './island/SaldanaTable.tsx'
import { TavernScene } from './TavernScene.tsx'
import { GameCorner, type TavernGameActions } from './tavernGame/GameCorner.tsx'
import { cornerLabels, cornersIn, TAVERN_LOOKS, type CornerId } from './tavernLooks.ts'
import { INK_BUTTON } from './theme.ts'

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
  /** Whom the player talks to at the bar, if anyone. */
  barGuest: BarGuestId | undefined
  onBarTalk: (guest: BarGuestId | undefined) => void
  onHearRumour: (about: PortId) => void
  onPayPilot: () => void
  onPayDiver: () => void
  onBarDeal: () => void
  onCollectWager: () => void
  onTellTale: () => void
  onAnswerSaldana: (answer: SaldanaAnswer) => void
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
      {corner === 'bar' && <BarCorner {...props} />}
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
      {corner === 'enrique' && (
        <SaldanaTable
          settled={saldanaNow(game)?.deal?.answer}
          onAnswer={props.onAnswerSaldana}
        />
      )}
    </section>
  )
}

/** The bar, or the talk with whoever the player walked up to there. */
const BarCorner = ({ game, portId, barGuest, onBarTalk, ...actions }: TavernPanelProps) => {
  const guests = barGuestsAt(game, portId)
  const guest = guests.find(({ id }) => id === barGuest)
  if (!guest) return <BarScene portId={portId} guests={guests} onTalk={onBarTalk} />
  return (
    <BarTalk
      key={guest.id}
      game={game}
      portId={portId}
      guest={guest}
      onHear={actions.onHearRumour}
      onPayPilot={actions.onPayPilot}
      onPayDiver={actions.onPayDiver}
      onTellTale={actions.onTellTale}
      onDeal={actions.onBarDeal}
      onCollectWager={actions.onCollectWager}
      onLeave={() => onBarTalk(undefined)}
    />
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
    case 'enrique':
      return 'Сивий іспанець із чорнилом на пальцях дивиться на двері. Він чекає на тебе.'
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
  const corners = cornersIn(portId, isMeetingHere(game))
  const advice = bestAdvice(game)
  const sailorPrice = formatPrice(sailorPriceFor(game))
  return (
    <section className="flex flex-col gap-2">
      {/* On a phone held sideways the whole hall stays in view, with its corners listed beside it. */}
      <div className="flex flex-col gap-2 short:flex-row short:items-start">
        <div className="mx-auto w-full max-w-[calc((100dvh-1.5rem)*2)] shrink-0 overflow-hidden rounded border-2 border-amber-900/50 shadow-inner short:mx-0 short:max-w-[calc((100dvh-13rem)*2)]">
          <TavernScene
            portId={portId}
            corners={corners}
            labels={labels}
            onPick={onPick}
            onPoint={setPointed}
          />
        </div>
        <CornerList corners={corners} labels={labels} onPick={onPick} />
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
        {advice && <b className="block font-semibold not-italic">Біля шинквасу. {advice}</b>}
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
