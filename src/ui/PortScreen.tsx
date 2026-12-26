import type { CrownId } from '../data/freeCity.ts'
import { letterForPort } from '../state/freeCity.ts'
import { SealDialog } from './island/SealDialog.tsx'
import { guestsAt } from './hiring/guests.ts'
import type { Post } from './people/cast.ts'
import { boardAt, findAt, type BoardSpot } from './board/boardSpots.ts'
import { barGuestsAt, type BarGuestId } from './bar/barGuests.ts'
import type { ConvoyActions } from './fleet/fleetActions.ts'
import { FleetRoads } from './fleet/FleetRoads.tsx'
import { convoysOf } from '../engine/convoys.ts'
import { FleetIcon } from './map/HudIcons.tsx'
import type { RelicId } from '../data/relics.ts'
import { BookButton } from './encyclopedia/BookButton.tsx'
import { playSound } from '../audio/sounds.ts'
import { useSoundscape } from '../audio/soundscape.ts'
import { SoundToggle } from './SoundToggle.tsx'
import { useEffect, useRef, useState } from 'react'
import type { GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import type { ShipTypeId } from '../data/ships.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { workshopsIn, type WorkshopId } from '../data/workshops.ts'
import { ownsWorkshop } from '../engine/production.ts'
import { cargoLoad } from '../engine/trade.ts'
import { amendsPrice, standingWith } from '../engine/reputation.ts'
import { StandingBadge } from './StandingBadge.tsx'
import { ChanceryDialog } from './ChanceryDialog.tsx'
import { isWanted, type GameState } from '../state/game.ts'
import { TradeBadge } from './Licence.tsx'
import { formatAmount } from './format.ts'
import { Barrel, Coin } from './GoodIcon.tsx'
import { Hourglass, PlaceIcon } from './PlaceIcon.tsx'
import { PortScene, type PlaceId, type Places } from './PortScene.tsx'
import { Market } from './market/Market.tsx'
import { marketSpotLabel, type MarketSpotId } from './market/marketSpots.ts'
import { PortVignette } from './PortVignette.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { INK_BUTTON, SEAL_BUTTON } from './theme.ts'
import { MS_PER_DAY, type Notice } from './useGame.ts'
import { useSeaClock } from './useSeaClock.ts'
import { TavernPanel, TavernStats } from './TavernPanel.tsx'
import type { SaldanaAnswer } from '../data/saldana.ts'
import { cornerLabels, TAVERN_LOOKS, type CornerId } from './tavernLooks.ts'
import { QuayStores, type SuppliesActions } from './SuppliesPanel.tsx'
import { ShipyardPanel } from './ShipyardPanel.tsx'
import type { CrewActions } from './TavernPanel.tsx'
import type { TavernGameActions } from './tavernGame/GameCorner.tsx'
import { matchHere } from '../state/tavernGames.ts'
import { WorkshopPanel } from './WorkshopPanel.tsx'
import { BankPanel, type BankActions } from './BankPanel.tsx'
import { BANK_SPOT_LABELS, type BankSpotId } from './bank/bankSpots.ts'
import type { YardSpotId } from './yard/yardLayout.ts'
import { yardLabel } from './yard/yardNotes.ts'
import type { StewardActions } from './StewardSection.tsx'
import { BANKS, hasBank } from '../data/bank.ts'

type PortScreenProps = {
  game: GameState
  /** The port the ship lies in. */
  portId: PortId
  notice: Notice | undefined
  smugglingConfirmed: boolean
  onBuy: (goodId: GoodId, quantity: number) => void
  onSell: (goodId: GoodId, quantity: number) => void
  onBuyToStore: (goodId: GoodId, quantity: number) => void
  onSellFromStore: (goodId: GoodId, quantity: number) => void
  onBuyWorkshop: (workshopId: WorkshopId) => void
  onBuyWarehouse: () => void
  onUpgradeWarehouse: () => void
  onUpgradeWorkshop: (workshopId: WorkshopId) => void
  onBuyHouse: () => void
  onBuyManor: () => void
  onCollectRent: () => void
  /** Buys the governor's licence to trade in Spain's colonies. */
  onBuyLicence: () => void
  /** Pays the chancery to bring a bad standing with the port's country back to neutral. */
  onMakeAmends: () => void
  /** Buys the king's pardon: the navies stop hunting. */
  onBuyPardon: () => void
  /** Hands the council's letter and its gift to the chancery for a seal. */
  onGetSeal: () => void
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
  onHearRumour: (about: PortId) => void
  onBoardPassengers: (id: string) => void
  onBoardSettlers: () => void
  onTakeErrand: (id: string) => void
  onSupplyErrand: (id: string) => void
  onPayPilot: () => void
  onPayDiver: () => void
  /** Takes the offer of the guest at the bar. */
  onBarDeal: () => void
  onCollectWager: () => void
  onTellTale: () => void
  onAnswerSaldana: (answer: SaldanaAnswer) => void
  onSellAmbergris: () => void
  onSellRelic: (relic: RelicId) => void
  crewActions: CrewActions
  bankActions: BankActions
  stewardActions: StewardActions
  convoyActions: ConvoyActions
  gameActions: TavernGameActions
  onBuyConvoyShip: (type: ShipTypeId) => void
  onBuyShip: (type: ShipTypeId) => void
  onOrderShip: (type: ShipTypeId) => void
  onCollectShip: () => void
  onCollectShipForFleet: () => void
  onBuyCannons: (quantity: number) => void
  onSellCannons: (quantity: number) => void
  onRepair: (points?: number) => void
  supplies: SuppliesActions
  onWaitDay: () => void
  /** The encyclopedia lies open over the port: the workshop's clock waits. */
  isReading: boolean
  onOpenBook: () => void
  onClose: () => void
}

/** Where the player stands: on the quay choosing, or inside one of the open places. */
type View = 'quay' | 'market' | 'bank' | 'workshops' | 'tavern' | 'shipyard' | 'fleet'

const VIEW_TITLES = {
  market: 'Ринок',
  bank: 'Банк',
  workshops: 'Господарство',
  tavern: 'Таверна',
  shipyard: 'Верф',
  fleet: 'Флот',
} as const satisfies Record<Exclude<View, 'quay'>, string>

/** What a race leaves out stands shut, with the reason on its ribbon. */
const SHUT_IN_RACE = { isOpen: false, note: 'не в регаті' } as const

const placesIn = (isBankHere: boolean, isRace: boolean): Places => ({
  tavern: { label: 'Таверна', isOpen: true },
  market: { label: 'Ринок', isOpen: true },
  bank: isRace
    ? { label: 'Банк', ...SHUT_IN_RACE }
    : isBankHere
    ? { label: 'Банк', isOpen: true }
    : { label: 'Банк', isOpen: false, note: 'тут немає' },
  // Every port sells a warehouse and houses; some have workshops besides.
  workshops: isRace
    ? { label: 'Господарство', ...SHUT_IN_RACE }
    : { label: 'Господарство', isOpen: true },
  shipyard: { label: 'Верф', isOpen: true },
  harbour: { label: 'Вийти в море', isOpen: true },
})

/** The phone list leaves out the ship: the footer's "На мапу" already puts to sea. */
const PLACE_LIST = [
  'market',
  'tavern',
  'bank',
  'workshops',
  'shipyard',
] as const satisfies readonly PlaceId[]

const NOTICE_STYLE = {
  info: 'border-amber-900/30 bg-amber-900/5 text-stone-800',
  profit: 'border-[#4f6b2a]/50 bg-[#4f6b2a]/10 text-[#3b5220] text-lg font-semibold',
  loss: 'border-[#8a3a1e]/40 bg-[#8a3a1e]/10 text-[#7a3218]',
  error: 'border-[#8a3a1e]/40 bg-[#8a3a1e]/10 text-[#7a3218]',
} as const satisfies Record<Notice['tone'], string>

/** A receipt stays visible briefly even when the player traded far down the market. */
const PortNotice = ({ notice, market }: { notice: Notice | undefined; market: boolean }) => {
  const [unpinned, setUnpinned] = useState<Notice>()
  useEffect(() => {
    if (!notice?.warning) return
    const timer = window.setTimeout(() => setUnpinned(notice), 6000)
    return () => window.clearTimeout(timer)
  }, [notice])
  if (!notice) return null
  const pinned = market && notice.warning && unpinned !== notice
  return (
    <div
      className={`flex items-center rounded border font-sans ${
        pinned
          ? 'sticky top-0 z-10 border-[#8a3a1e]/50 bg-[#fbf3dd] text-sm shadow-md'
          : NOTICE_STYLE[notice.tone]
      }`}
    >
      <p role="status" className="flex-1 px-3 py-2">
        {notice.text}
        {notice.warning && (
          <span className="block text-sm font-semibold text-[#8a3a1e]">{notice.warning}</span>
        )}
      </p>
      {pinned && (
        <button
          type="button"
          aria-label="Відкріпити повідомлення про угоду"
          className="min-h-11 min-w-11 text-xl"
          onClick={() => setUnpinned(notice)}
        >
          ×
        </button>
      )}
    </div>
  )
}

/** The port, opened over the map: first the harbour scene, then the place the player picks. */
export const PortScreen = (props: PortScreenProps) => {
  const { game, portId, notice, onWaitDay, onClose } = props
  // A match on the table when the game was closed is waiting there now.
  const [isAtTable] = useState(() => matchHere(game) !== undefined)
  const [view, setView] = useState<View>(isAtTable ? 'tavern' : 'quay')
  // Inside the tavern: the corner of the hall the player stands at, if any.
  const [corner, setCorner] = useState<CornerId | undefined>(isAtTable ? 'game' : undefined)
  // At the hiring table: whom the player talks to; the seat may empty when the day turns.
  const [talkingTo, setTalkingTo] = useState<Post | undefined>(undefined)
  // The same at the bar.
  const [barGuest, setBarGuest] = useState<BarGuestId | undefined>(undefined)
  // The same by the notice board: a paper taken down, or a party of travellers.
  const [boardSpot, setBoardSpot] = useState<BoardSpot | undefined>(undefined)
  const isTalking =
    (corner === 'board' && findAt(boardAt(game, portId), boardSpot) !== undefined) ||
    (corner === 'hire' && guestsAt(game, portId).some(({ post }) => post === talkingTo)) ||
    (corner === 'bar' && barGuestsAt(game, portId).some(({ id }) => id === barGuest))
  const endTalk = () => {
    setTalkingTo(undefined)
    setBarGuest(undefined)
    setBoardSpot(undefined)
  }
  // Inside the bank: the place in the hall the player walked up to, if any.
  const [bankSpot, setBankSpot] = useState<BankSpotId | undefined>(undefined)
  // In the yard of the player's holdings: the workshop, warehouse or desk walked up to, if any.
  const [yardSpot, setYardSpot] = useState<YardSpotId | undefined>(undefined)
  // On the market square: the stall walked up to, if any.
  const [marketSpot, setMarketSpot] = useState<MarketSpotId | undefined>(undefined)
  // The fleet's books are looked through on the quay.
  useSoundscape('port', view === 'fleet' ? 'quay' : view)
  const goTo = (next: View) => {
    if (next !== view && (next === 'tavern' || next === 'bank')) playSound({ sound: 'door', volume: 0.6 })
    endTalk()
    setCorner(undefined)
    setBankSpot(undefined)
    setYardSpot(undefined)
    setMarketSpot(undefined)
    setView(next)
  }
  const isAtStall = view === 'market' && marketSpot !== undefined
  const isAtStore =
    view === 'workshops' &&
    yardSpot !== undefined &&
    yardSpot !== 'houses' &&
    yardSpot !== 'land' &&
    yardSpot !== 'steward'
  const isAtCorner =
    (view === 'tavern' && corner !== undefined) ||
    (view === 'bank' && bankSpot !== undefined) ||
    (view === 'workshops' && yardSpot !== undefined) ||
    isAtStall
  // People fill these views, so a small phone gives them the room of the header and the footer.
  const isHiring = view === 'tavern' && (corner === 'hire' || corner === 'tables' || corner === 'bar' || corner === 'board' || corner === 'enrique')
  const isRoomy = isHiring || view === 'market' || view === 'fleet' || (isAtStore && yardSpot === 'warehouse')
  const leaveCorner = () => {
    endTalk()
    setCorner(undefined)
    setBankSpot(undefined)
    setYardSpot(undefined)
    setMarketSpot(undefined)
  }
  // Each place opens at its top, not where the last one was scrolled to.
  const ledger = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ledger.current?.scrollTo({ top: 0 })
  }, [view, corner, bankSpot, yardSpot, marketSpot, isTalking])
  const back = () =>
    isTalking ? endTalk() : isAtCorner ? leaveCorner() : goTo('quay')
  const { isWaiting, waitDay } = useDayWait(onWaitDay)
  const places = placesIn(hasBank(portId), game.regatta !== undefined)
  const [isWorkPaused, setWorkPaused] = useState(false)
  const ownsWorkshopHere = workshopsIn(portId).some(({ id }) => ownsWorkshop(game.estate, id))
  // Watching your own workshop, the day runs on in real time as it does at sea.
  const isWorkClockOn = view === 'workshops' && ownsWorkshopHere && !isWaiting && !props.isReading
  const workFraction = useSeaClock(
    isWorkClockOn && !isWorkPaused,
    MS_PER_DAY,
    onWaitDay,
    WORK_CLOCK,
  )

  const pick = (place: PlaceId) => {
    if (place === 'harbour') onClose()
    else goTo(place)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      if (isWaiting) return
      if (view === 'quay') onClose()
      else if (isTalking) endTalk()
      else if (view === 'tavern' && corner) setCorner(undefined)
      else if (view === 'bank' && bankSpot) setBankSpot(undefined)
      else if (view === 'workshops' && yardSpot) setYardSpot(undefined)
      else if (view === 'market' && marketSpot) setMarketSpot(undefined)
      else setView('quay')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, view, corner, bankSpot, yardSpot, marketSpot, isTalking, isWaiting])

  /** Waiting a day and leaving: under every view, and beside the harbour on a phone held sideways. */
  const wayOut = (
    <>
      <button
        type="button"
        onClick={waitDay}
        disabled={isWaiting}
        className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap sm:flex-none ${INK_BUTTON} py-2!`}
      >
        <Hourglass />
        <span>
          Чекати день<span className="hidden sm:inline short:hidden"> у порту</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onClose}
        className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap sm:flex-none ${SEAL_BUTTON}`}
      >
        <PlaceIcon place="harbour" className="h-5 w-5" ink="#fef3c7" />
        На мапу
      </button>
    </>
  )

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/55 sm:safe-p-3 short:safe-p-1! backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Порт ${PORTS[portId].name}`}
        aria-busy={isWaiting}
        onClick={(event) => event.stopPropagation()}
        className="relative flex h-full w-full max-w-6xl flex-col sm:h-auto short:h-full! sm:max-h-full sm:rounded-md sm:border-4 sm:border-double border-amber-900/70 bg-[#f4e9cc] safe-p-0 font-serif text-stone-800 shadow-2xl shadow-black/60 sm:p-0"
      >
        {isWaiting && <DayPassing />}
        <div className={`shrink-0 ${isRoomy ? 'short:hidden' : ''}`}>
          <PortHeader
            game={game}
            portId={portId}
            hasVignette={view !== 'quay'}
            isFleetOpen={view === 'fleet'}
            onFleet={() => goTo(view === 'fleet' ? 'quay' : 'fleet')}
            onMakeAmends={props.onMakeAmends}
            onBuyPardon={props.onBuyPardon}
            onGetSeal={props.onGetSeal}
            onOpenBook={props.onOpenBook}
            onClose={onClose}
          />
        </div>
        {view !== 'quay' && (
          <nav className="flex shrink-0 items-center gap-1.5 border-b sm:gap-3 border-amber-900/30 px-3 py-2 sm:px-5 short:py-1!">
            <button
              type="button"
              onClick={back}
              className={`shrink-0 whitespace-nowrap ${INK_BUTTON}`}
            >
              {isTalking ? (
                corner === 'bar' ? '← Назад' : corner === 'board' ? '← До дошки' : '← До столу'
              ) : isAtCorner ? (
                view === 'workshops' ? '← До двору' : view === 'market' ? '← На площу' : '← До зали'
              ) : (
                <>
                  ←<span className={view === 'market' ? 'max-[350px]:sr-only' : ''}> До порту</span>
                </>
              )}
            </button>
            <h2 className="truncate text-lg font-semibold text-stone-900 sm:text-xl">
              {view === 'tavern'
                ? corner
                  ? isTalking
                    ? boardSpot?.kind === 'notice' && corner === 'board'
                      ? 'Доручення'
                      : 'Розмова'
                    : cornerLabels(portId)[corner]
                  : TAVERN_LOOKS[portId].name
                : view === 'bank' && hasBank(portId)
                  ? bankSpot
                    ? BANK_SPOT_LABELS[bankSpot]
                    : BANKS[portId].name
                  : view === 'workshops' && yardSpot
                    ? yardLabel(portId, yardSpot)
                    : view === 'market' && marketSpot
                      ? marketSpotLabel(marketSpot)
                      : VIEW_TITLES[view]}
            </h2>
            {view === 'tavern' && <TavernStats game={game} />}
            {view === 'market' && (
              <div className="ml-auto">
                <TradeBadge game={game} portId={portId} onBuyLicence={props.onBuyLicence} />
              </div>
            )}
          </nav>
        )}
        <div
          ref={ledger}
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 short:py-1.5!"
        >
          {/* At a stall the merchant says it himself, in the storehouse the goods show it; only a
              warning is worth the room above them. */}
          <PortNotice
            notice={(isAtStall || isAtStore) && notice?.tone !== 'error' && !notice?.warning ? undefined : notice}
            market={view === 'market'}
          />
          {view === 'quay' && (
            // On a phone held sideways the picture takes the height, everything else stands beside it.
            <div className="flex flex-col gap-3 short:min-h-0 short:flex-1 short:flex-row-reverse">
              <div className="flex flex-col gap-2 short:w-40 short:shrink-0 short:overflow-y-auto">
                <QuayStores game={game} portId={portId} supplies={props.supplies} />
                <div className="mt-auto hidden flex-col gap-2 font-sans short:flex">{wayOut}</div>
              </div>
              <Quay portId={portId} places={places} onPick={pick} />
            </div>
          )}
          {view === 'market' && (
            <Market {...props} spot={marketSpot} onSpot={setMarketSpot} />
          )}
          {view === 'workshops' && (
            <WorkshopPanel
              {...props}
              spot={yardSpot}
              onSpot={setYardSpot}
              clock={
                isWorkClockOn
                  ? {
                      dayFraction: workFraction,
                      isPaused: isWorkPaused,
                      onTogglePause: () => setWorkPaused((paused) => !paused),
                    }
                  : undefined
              }
            />
          )}
          {view === 'tavern' && (
            <TavernPanel
              {...props}
              corner={corner}
              onCorner={setCorner}
              talkingTo={talkingTo}
              onTalk={setTalkingTo}
              barGuest={barGuest}
              onBarTalk={setBarGuest}
              boardSpot={boardSpot}
              onBoardSpot={setBoardSpot}
            />
          )}
          {view === 'shipyard' && <ShipyardPanel {...props} />}
          {view === 'fleet' && <FleetRoads game={game} actions={props.convoyActions} />}
          {view === 'bank' && hasBank(portId) && (
            <BankPanel {...props} portId={portId} spot={bankSpot} onSpot={setBankSpot} />
          )}
        </div>
        <footer
          className={`flex shrink-0 justify-end gap-2 border-t border-amber-900/30 px-3 py-2.5 font-sans sm:px-5 sm:py-3 short:py-1.5! ${isRoomy || view === 'quay' ? 'short:hidden' : ''} ${isTalking || isAtStall || yardSpot === 'warehouse' || corner === 'tables' ? 'max-sm:hidden' : ''}`}
        >
          {wayOut}
        </footer>
      </section>
    </div>
  )
}

/** The workshop clock keeps its place in the day while the player stays in port. */
const WORK_CLOCK = 'workshop'

/** How long a day ashore takes to pass on screen. */
const DAY_WAIT_MS = 1600

/** Waiting a day plays a short hourglass first, then the day turns over. */
const useDayWait = (onWaitDay: () => void) => {
  const [isWaiting, setWaiting] = useState(false)
  const latest = useRef(onWaitDay)
  useEffect(() => {
    latest.current = onWaitDay
  }, [onWaitDay])
  useEffect(() => {
    if (!isWaiting) return
    const timer = window.setTimeout(() => {
      latest.current()
      setWaiting(false)
    }, DAY_WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [isWaiting])
  return { isWaiting, waitDay: () => setWaiting(true) }
}

/** Over the whole ledger while a day passes: an hourglass turning and the sun crossing the sky. */
const DayPassing = () => (
  <div
    role="status"
    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#f4e9cc]/85 font-serif backdrop-blur-[2px] sm:rounded-md"
  >
    <Hourglass className="port-hourglass h-16 w-16" />
    <p className="text-xl text-stone-800 italic">Минає день у порту…</p>
    <div className="h-1.5 w-48 overflow-hidden rounded-full border border-amber-900/40 bg-[#efe1bd]">
      <div
        className="port-day-progress h-full bg-[#7a4a22]"
        style={{ animationDuration: `${DAY_WAIT_MS}ms` }}
      />
    </div>
  </div>
)

type QuayProps = {
  portId: PortId
  places: Places
  onPick: (place: PlaceId) => void
}

/** The harbour scene; on narrow screens the same places also come as a plain list below it. */
const Quay = ({ portId, places, onPick }: QuayProps) => (
  <>
    {/* On a phone held sideways the picture is kept small enough to be seen whole. */}
    <div className="short:flex short:min-h-0 short:min-w-0 short:flex-1 short:items-center short:[container-type:size]">
      <div className="mx-auto w-full max-w-[calc((100dvh-1.5rem)*2)] shrink-0 short:max-w-[min(100cqw,200cqh)] overflow-hidden rounded border-2 border-amber-900/50 shadow-inner">
        <PortScene portId={portId} places={places} onPick={onPick} />
      </div>
    </div>
    <p className="hidden text-center text-sm text-stone-600 italic sm:block short:hidden">
      Обери, куди піти: клацни на будівлю.
    </p>
    <ul className="flex flex-col gap-1.5 font-sans sm:hidden">
      {PLACE_LIST.map((place) => {
        const { label, isOpen, note } = places[place]
        return (
          <li key={place}>
            <button
              type="button"
              disabled={!isOpen}
              onClick={() => onPick(place)}
              className="flex min-h-12 w-full items-center gap-3 rounded border border-amber-900/40 bg-[#efe1bd] px-3 py-1.5 text-left shadow-sm active:scale-[0.98] disabled:border-amber-900/20 disabled:bg-transparent disabled:shadow-none"
            >
              <PlaceIcon
                place={place}
                className={`h-8 w-8 shrink-0 ${isOpen ? '' : 'opacity-40 grayscale'}`}
              />
              <span
                className={`truncate font-semibold ${isOpen ? 'text-stone-900' : 'text-stone-500'}`}
              >
                {label}
              </span>
              <span className="ml-auto shrink-0 text-xs text-stone-500 italic">
                {isOpen ? '›' : note}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  </>
)

type PortHeaderProps = {
  game: GameState
  portId: PortId
  /** The small harbour engraving; left out on the quay, where the big scene shows. */
  hasVignette: boolean
  isFleetOpen: boolean
  /** Opens the whole fleet: orders to every ship, wherever she lies. */
  onFleet: () => void
  onMakeAmends: () => void
  onBuyPardon: () => void
  onGetSeal: () => void
  onOpenBook: () => void
  onClose: () => void
}

const HEADER_ICON_BUTTON =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded border border-amber-900/30 bg-[#f4e9cc]/90 text-stone-700 hover:bg-amber-100'

const PortHeader = ({
  game,
  portId,
  hasVignette,
  isFleetOpen,
  onFleet,
  onMakeAmends,
  onBuyPardon,
  onGetSeal,
  onOpenBook,
  onClose,
}: PortHeaderProps) => {
  const { player } = game
  const stateId = PORT_STATE[portId]
  const [isChanceryOpen, setChanceryOpen] = useState(false)
  /** The country whose seal is being asked for; it stays on the desk once the seal is there. */
  const [sealing, setSealing] = useState<CrownId>()
  const letter = letterForPort(game)
  // The chancery has something to sell: amends for a bad standing, or a pardon.
  const hasBusiness = !game.regatta && (amendsPrice(game.reputation, stateId) > 0 || isWanted(game))
  return (
    <header className="relative shrink-0 overflow-hidden border-b border-amber-900/40">
      {hasVignette && (
        <div className="short:hidden">
          <PortVignette portId={portId} />
        </div>
      )}
      <div
        className={`relative flex flex-wrap items-center gap-x-2 gap-y-2 px-3 py-3 sm:gap-x-5 sm:px-5 short:gap-x-2! short:px-3! ${hasVignette ? 'sm:py-6' : ''} short:py-1.5! short:pr-12!`}
      >
        <svg
          viewBox="-14 -14 28 28"
          className="h-11 w-11 shrink-0 drop-shadow sm:h-14 sm:w-14 short:h-9! short:w-9!"
          aria-hidden="true"
        >
          <CoatOfArms stateId={stateId} x={0} y={0} size={24} />
        </svg>
        <div className="mr-auto min-w-0 rounded bg-[#f4e9cc]/80 px-2 py-0.5 max-sm:max-w-[calc(100%-5.5rem)] sm:bg-transparent sm:p-0">
          <h1 className="text-2xl leading-tight font-bold whitespace-nowrap text-stone-900 sm:text-4xl short:text-2xl!">
            {PORTS[portId].name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600 italic">
            {STATES[stateId].name}
            <StandingBadge standing={standingWith(game.reputation, stateId)} />
            {hasBusiness && (
              <button
                type="button"
                onClick={() => setChanceryOpen(true)}
                className="relative rounded border border-amber-950 bg-[#5a3a1c] px-2 py-0.5 font-sans text-xs font-semibold text-amber-100 not-italic shadow after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:bg-[#6e4823]"
              >
                Викупити
              </button>
            )}
            {letter && (
              <button
                type="button"
                onClick={() => setSealing(letter.crown)}
                className="relative rounded border border-amber-950 bg-[#5a3a1c] px-2 py-0.5 font-sans text-xs font-semibold whitespace-nowrap text-amber-100 not-italic shadow after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:bg-[#6e4823]"
              >
                Лист ради
              </button>
            )}
          </p>
          {sealing && (
            <SealDialog
              game={game}
              crown={sealing}
              onSeal={onGetSeal}
              onClose={() => setSealing(undefined)}
            />
          )}
          {isChanceryOpen && hasBusiness && (
            <ChanceryDialog
              game={game}
              stateId={stateId}
              onMakeAmends={onMakeAmends}
              onBuyPardon={onBuyPardon}
              onClose={() => setChanceryOpen(false)}
            />
          )}
        </div>
        {/* On a phone these two close the row of figures instead of taking a row of their own. */}
        <div className="flex gap-1.5 max-sm:order-last max-sm:ml-auto">
          <BookButton onOpen={onOpenBook} className={HEADER_ICON_BUTTON} />
          <SoundToggle className={HEADER_ICON_BUTTON} />
        </div>
        <dl className="flex gap-1.5 font-sans text-sm sm:gap-2 sm:text-base short:gap-1.5! short:text-sm!">
          <div className="flex items-center gap-1.5 rounded border border-amber-900/30 bg-[#f4e9cc]/90 px-2.5 py-1">
            <Coin className="h-5 w-5" />
            <dt className="sr-only">Гаманець</dt>
            <dd className="font-bold text-amber-900 tabular-nums">{formatAmount(player.gold)}</dd>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-amber-900/30 bg-[#f4e9cc]/90 px-2.5 py-1">
            <Barrel className="h-5 w-5" />
            <dt className="sr-only">Трюм</dt>
            <dd className="font-bold tabular-nums">
              {formatAmount(cargoLoad(player))}/{formatAmount(player.holdCapacity)}
            </dd>
          </div>
          {!game.regatta && <div>
            <dt className="sr-only">Флот</dt>
            <dd>
              <button
                type="button"
                onClick={onFleet}
                aria-pressed={isFleetOpen}
                title="Флот: накази кораблям під капітанами"
                className={`flex items-center gap-1.5 rounded border px-2.5 py-1 whitespace-nowrap hover:bg-amber-100 ${isFleetOpen ? 'border-amber-900/70 bg-amber-100' : 'border-amber-900/30 bg-[#f4e9cc]/90'}`}
              >
                <FleetIcon className="h-5 w-5" />
                <span className="font-semibold max-sm:sr-only short:sr-only">Флот</span>
                <span className="font-bold tabular-nums">{convoysOf(game.convoys).length}</span>
              </button>
            </dd>
          </div>}
        </dl>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрити порт"
        className="absolute top-1.5 right-2 rounded bg-[#f4e9cc]/80 px-2 text-2xl leading-none text-stone-600 hover:text-stone-900"
      >
        ×
      </button>
    </header>
  )
}
