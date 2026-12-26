import type { ConvoyActions } from './fleet/fleetActions.ts'
import { useState } from 'react'
import { OFFICER_ROLES, type OfficerRole } from '../data/crew.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { officersAboard } from '../engine/crew.ts'
import type { PortId } from '../data/ports.ts'
import { MAX_ERRANDS } from '../engine/errands.ts'
import {
  rumourPriceFor,
  sailorPriceFor,
} from '../state/game.ts'
import type { SaldanaAnswer } from '../data/saldana.ts'
import { isMeetingHere, saldanaNow } from '../state/saldana.ts'
import { settlersHere } from '../state/village.ts'
import type { GameState } from '../state/game.ts'
import { formatPrice } from './format.ts'
import type { StewardActions } from './StewardSection.tsx'
import { guestsAt } from './hiring/guests.ts'
import { HireTalk } from './hiring/HireTalk.tsx'
import { HiringTable } from './hiring/HiringTable.tsx'
import { SailorsMuster } from './hiring/SailorsMuster.tsx'
import type { Post } from './people/cast.ts'
import { barGuestsAt, bestAdvice, type BarGuestId } from './bar/barGuests.ts'
import { BoardCorner } from './board/BoardCorner.tsx'
import type { BoardSpot } from './board/boardSpots.ts'
import { BarScene } from './bar/BarScene.tsx'
import { BarTalk } from './bar/BarTalk.tsx'
import { SaldanaTable } from './island/SaldanaTable.tsx'
import { TavernScene } from './TavernScene.tsx'
import { GameCorner, type TavernGameActions } from './tavernGame/GameCorner.tsx'
import { cornerLabels, cornersIn, TAVERN_LOOKS, type CornerId } from './tavernLooks.ts'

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
  /** The paper or the party the player looks at by the notice board, if any. */
  boardSpot: BoardSpot | undefined
  onBoardSpot: (spot: BoardSpot | undefined) => void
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
        <BoardCorner
          game={game}
          portId={portId}
          spot={props.boardSpot}
          onSpot={props.onBoardSpot}
          onTakeErrand={props.onTakeErrand}
          onSupplyErrand={props.onSupplyErrand}
          onBoardPassengers={props.onBoardPassengers}
          onBoardSettlers={props.onBoardSettlers}
        />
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
      {!game.regatta && (
        <span>
          Доручення{' '}
          <b className="text-stone-900">
            {(game.player.errands ?? []).length} / {MAX_ERRANDS}
          </b>
        </span>
      )}
    </p>
  )
}

const hintFor = (corner: CornerId, portId: PortId, sailorPrice: string): string => {
  const look = TAVERN_LOOKS[portId]
  switch (corner) {
    case 'tables':
      return `Моряки п’ють і грають. Хто без корабля, піде до тебе в команду: ${sailorPrice} дукатів за матроса.`
    case 'board':
      return 'На дошці висять доручення магістрату: зніми папір і читай. Поруч чекають ті, хто шукає корабель.'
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

/** A race has no errands, passengers, games or story. */
const openCorners = (game: GameState, portId: PortId): readonly CornerId[] =>
  game.regatta
    ? cornersIn(portId).filter((corner) => corner !== 'board' && corner !== 'game')
    : cornersIn(portId, isMeetingHere(game))

type HallProps = {
  game: GameState
  portId: PortId
  onPick: (corner: CornerId) => void
}

/** The painted hall; on narrow screens the same corners also come as a plain list below it. */
const Hall = ({ game, portId, onPick }: HallProps) => {
  const [pointed, setPointed] = useState<CornerId | undefined>(undefined)
  const labels = cornerLabels(portId)
  const corners = openCorners(game, portId)
  const advice = bestAdvice(game)
  const sailorPrice = formatPrice(sailorPriceFor(game))
  return (
    <section className="flex flex-col gap-2">
      {/* On a phone held sideways the whole hall stays in view, with its corners listed beside it. */}
      <div className="flex flex-col gap-2 short:flex-row short:items-start">
        <div className="mx-auto w-full max-w-[calc((100dvh-1.5rem)*2)] shrink-0 overflow-hidden rounded border-2 border-amber-900/50 shadow-inner short:mx-0 short:max-w-[calc((100dvh-13rem)*2)]">
          <TavernScene portId={portId} corners={corners} labels={labels} onPick={onPick} onPoint={setPointed} />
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
        портів{game.regatta ? '' : ', біля дошки чекає посланець магістрату'}.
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
