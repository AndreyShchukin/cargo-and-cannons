import { convoysOf } from '../../engine/convoys.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PORTS, type PortId } from '../../data/ports.ts'
import { cargoLoad } from '../../engine/trade.ts'
import { isWanted, type GameState } from '../../state/game.ts'
import { formatAmount, formatDays, formatDucats, formatSignedDucats } from '../format.ts'
import { dailyBudget } from '../../engine/budget.ts'
import { barrelsAboard, chargesOf, foodDays, medicineOf } from '../../engine/supplies.ts'
import { sickCount } from '../../engine/crew.ts'
import {
  FOOD_WARNING_DAYS,
  LOW_CHARGES_VOLLEYS,
  medicineCapacity,
  PATIENTS_PER_CHEST,
} from '../../data/supplies.ts'
import { GAIN_TEXT, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { OFFICER_ROLES, OFFICERS, type OfficerRole } from '../../data/crew.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { DayClock } from './DayClock.tsx'
import { freePoints, levelOf } from '../../engine/career.ts'
import { SAIL_SPEEDS, type SailSpeed } from '../useGame.ts'
import {
  AnchorIcon,
  BreadIcon,
  MedicineIcon,
  CannonIcon,
  CaskIcon,
  ChestIcon,
  CoinIcon,
  DividersIcon,
  HullIcon,
  PennantIcon,
  SailorIcon,
  ScalesIcon,
  FleetIcon,
} from './HudIcons.tsx'

type HudProps = {
  game: GameState
  /** The port the ship lies in, if any. */
  portId: PortId | undefined
  isHoldOpen: boolean
  onToggleHold: () => void
  isCaptainOpen: boolean
  onToggleCaptain: () => void
  isLedgerOpen: boolean
  onToggleLedger: () => void
  isCrewOpen: boolean
  onToggleCrew: () => void
  isConvoysOpen: boolean
  onToggleConvoys: () => void
  isHoldingsOpen: boolean
  onToggleHoldings: () => void
  onOpenPort: () => void
  clock: Clock
  /** Hour of the day, 0–24. */
  hour: number
}

/** The controls of time while the ship is under way; in port and at anchor time stands still. */
export type Clock = {
  isPaused: boolean
  togglePause: () => void
  speed: SailSpeed
  setSpeed: (speed: SailSpeed) => void
}

/** How long a tapped figure's note stays under the strip. */
const NOTE_MS = 3500

/** Below this share of her timbers the hull figure turns brick red. */
const WEAK_HULL = 0.5

/**
 * The strip along the top of the map: one low row on a wide screen, two on a phone.
 * The top line is the ship, the day and the port; the bottom line is a row of figures,
 * each an icon and a number, so that more (provisions, medicine, shot) can join it later.
 */
export const Hud = ({
  game,
  portId,
  isHoldOpen,
  onToggleHold,
  isCaptainOpen,
  onToggleCaptain,
  isLedgerOpen,
  onToggleLedger,
  isCrewOpen,
  onToggleCrew,
  isConvoysOpen,
  onToggleConvoys,
  isHoldingsOpen,
  onToggleHoldings,
  onOpenPort,
  clock,
  hour,
}: HudProps) => {
  const [note, setNote] = useState<string>()
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(undefined), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])
  const headerRef = useHudBottom()
  const showNote = (text: string) => setNote((shown) => (shown === text ? undefined : text))

  const { player, ship } = game
  const net = dailyBudget(game).net
  const shipType = SHIP_TYPES[ship.type]
  const hullShare = ship.hull / shipType.hull
  const load = cargoLoad(player)
  const holdText = `Трюм: ${formatAmount(load)} з ${formatAmount(player.holdCapacity)}. Натисни, щоб побачити вантаж`
  const hullText = `Корпус: ${Math.round(hullShare * 100)}%. Лагодять на верфі`
  const charges = chargesOf(game.stores, ship.cannons)
  const isLowOnCharges = charges < ship.cannons * LOW_CHARGES_VOLLEYS
  const gunsText =
    `Гармати: ${ship.cannons} з ${shipType.gunPorts} гнізд. ` +
    `Зарядів ${charges}` +
    (ship.cannons > 0 ? `, на ${Math.floor(charges / ship.cannons)} залп.` : '') +
    ' Поповнюють у порту'
  const food = foodDays(game.stores, game.crew)
  const foodText = `Провізії на ${Number.isFinite(food) ? formatDays(food) : 'скільки завгодно'} (${formatAmount(barrelsAboard(game.stores))} бочок). Поповнюють у порту`
  const medicineText = `Ліки: ${medicineOf(game.stores)} з ${medicineCapacity(ship.type)} скринь, кожна лікує ${PATIENTS_PER_CHEST} хворих. Поповнюють у порту`
  const wantedText = `Тебе шукає флот ще ${game.wantedUntil - game.day} дн. за напад на купця. Штраф флоту знімає розшук`

  return (
    <header
      ref={headerRef}
      className={`${PARCHMENT_CARD} absolute top-2 right-2 left-2 flex flex-col gap-1 px-1.5 py-1.5 font-serif sm:top-3 sm:right-auto sm:left-3 sm:max-w-[calc(100%-1.5rem)] sm:flex-row sm:items-center sm:gap-3 sm:px-3`}
    >
      <div className="flex min-w-0 items-center gap-2 sm:contents">
        <button
          type="button"
          onClick={onToggleCaptain}
          aria-expanded={isCaptainOpen}
          className="flex min-w-0 items-center gap-1.5 rounded px-0.5 hover:bg-amber-900/10"
          title={`Капітан ${game.captain.name}, ${shipType.name.toLowerCase()} «${game.captain.shipName}». Рівень і навички`}
        >
          <span className="truncate text-base font-semibold text-[#5a3a1c] italic">
            «{game.captain.shipName}»
          </span>
          <span className="rounded border border-amber-900/30 bg-[#efe1bd] px-1 font-sans text-xs font-semibold text-[#5a3a1c] tabular-nums">
            {levelOf(game.career)}
            {freePoints(game.career) > 0 ? '+' : ''}
          </span>
        </button>
        <Divider />
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            key={game.day}
            className="hud-day-turn font-sans text-sm font-bold whitespace-nowrap tabular-nums"
            title={`День ${game.day}`}
          >
            <span className="font-serif text-xs font-normal text-stone-500">День</span> {game.day}
          </span>
          <DayClock hour={hour} />
          {game.voyage ? (
            <TimeControls clock={clock} />
          ) : (
            <button
              type="button"
              onClick={() =>
                showNote('Час іде лише в плаванні. Поки корабель стоїть, світ чекає на тебе.')
              }
              className="text-stone-500"
              title="Час іде лише в плаванні. Поки корабель стоїть, світ чекає на тебе."
              aria-label="Час стоїть"
            >
              <svg
                viewBox="-10 -10 20 20"
                className="h-4 w-4"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M-5 -8 H5 M-5 8 H5 M-4 -8 Q-4 -2 0 0 Q4 -2 4 -8 M-4 8 Q-4 2 0 0 Q4 2 4 8" />
              </svg>
            </button>
          )}
        </div>
        {portId && (
          <button
            type="button"
            onClick={onOpenPort}
            title={`Зайти в порт ${PORTS[portId].name}`}
            className={`${SEAL_BUTTON} ml-auto flex shrink-0 items-center gap-1 px-2! py-0.5! text-sm whitespace-nowrap sm:order-last sm:ml-0`}
          >
            <AnchorIcon className="h-3.5 w-3.5" />
            {PORTS[portId].name}
          </button>
        )}
      </div>
      <Divider className="hidden sm:block" />
      <ul className="flex flex-wrap items-center gap-x-0.5 gap-y-0.5 sm:gap-x-3">
        <Figure
          icon={<CoinIcon />}
          title={`Гаманець: ${formatDucats(player.gold)}. Натисни, щоб відкрити рахункову книгу`}
          onClick={onToggleLedger}
          isOpen={isLedgerOpen}
        >
          <span className="text-amber-900">{formatAmount(player.gold)}</span>
        </Figure>
        <Figure icon={<CaskIcon />} title={holdText} onClick={onToggleHold} isOpen={isHoldOpen}>
          <span className="relative">
            <span>
              {formatAmount(load)}
              <span className="font-normal text-stone-500">
                /{formatAmount(player.holdCapacity)}
              </span>
            </span>
            <FillBar share={load / Math.max(1, player.holdCapacity)} />
          </span>
        </Figure>
        <Figure icon={<HullIcon />} title={hullText} onClick={() => showNote(hullText)}>
          <span className={hullShare < WEAK_HULL ? LOSS_TEXT : ''}>
            {Math.round(hullShare * 100)}
            <span className="hidden sm:inline">%</span>
          </span>
        </Figure>
        <Figure icon={<CannonIcon />} title={gunsText} onClick={() => showNote(gunsText)}>
          {ship.cannons}
          {ship.cannons > 0 && (
            <span className={`font-normal ${isLowOnCharges ? LOSS_TEXT : 'text-stone-500'}`}>
              ·{charges}
            </span>
          )}
        </Figure>
        <Figure icon={<BreadIcon />} title={foodText} onClick={() => showNote(foodText)}>
          <span className={food <= FOOD_WARNING_DAYS ? LOSS_TEXT : ''}>
            {Number.isFinite(food) ? food : '∞'}
          </span>
        </Figure>
        <Figure icon={<MedicineIcon />} title={medicineText} onClick={() => showNote(medicineText)}>
          <span className={medicineOf(game.stores) === 0 ? LOSS_TEXT : ''}>
            {medicineOf(game.stores)}
          </span>
        </Figure>
        <Figure
          icon={<SailorIcon />}
          title={`${crewTitle(game)}. Натисни, щоб побачити всіх найнятих`}
          onClick={onToggleCrew}
          isOpen={isCrewOpen}
        >
          <span className={isShortHanded(game) ? LOSS_TEXT : ''}>{game.crew.sailors}</span>
          {sickCount(game.crew) > 0 && (
            <span className={`text-xs ${LOSS_TEXT}`}>+{sickCount(game.crew)}</span>
          )}
          {OFFICER_ROLES.map((role) =>
            game.crew[role] ? <OfficerMark key={role} role={role} /> : null,
          )}
        </Figure>
        {convoysOf(game.convoys).length > 0 && (
          <Figure
            icon={<FleetIcon />}
            title={`Конвої: ${convoysOf(game.convoys).length}. Натисни, щоб побачити їхні маршрути`}
            onClick={onToggleConvoys}
            isOpen={isConvoysOpen}
          >
            {convoysOf(game.convoys).length}
          </Figure>
        )}
        <Figure
          icon={<ChestIcon />}
          title={`Володіння: ${formatSignedDucats(net)} на день без твоєї торгівлі. Натисни, щоб побачити склади, майстерні, нерухомість і найнятих`}
          onClick={onToggleHoldings}
          isOpen={isHoldingsOpen}
        >
          <span className={net < 0 ? LOSS_TEXT : GAIN_TEXT}>
            {net > 0 ? '+' : net < 0 ? '−' : ''}
            {formatAmount(Math.abs(net))}
          </span>
        </Figure>
        {isWanted(game) && (
          <Figure icon={<PennantIcon />} title={wantedText} onClick={() => showNote(wantedText)}>
            <span className={LOSS_TEXT}>{game.wantedUntil - game.day}</span>
          </Figure>
        )}
      </ul>
      {note && (
        <p
          role="status"
          className="absolute top-full left-0 mt-1 max-w-80 rounded border border-amber-900/30 bg-[#f4e9cc] px-2 py-1 font-sans text-xs text-stone-700 shadow"
        >
          {note}
        </p>
      )}
    </header>
  )
}

/**
 * Keeps the CSS variable --hud-bottom at the strip's lower edge, so the cards that open
 * under it (captain, ledger, hold) sit just below however many rows it wraps to.
 */
const useHudBottom = () => {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const header = ref.current
    if (!header) return
    const root = document.documentElement
    const update = () =>
      root.style.setProperty('--hud-bottom', `${header.getBoundingClientRect().bottom}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(header)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--hud-bottom')
    }
  }, [])
  return ref
}

const Divider = ({ className = '' }: { className?: string }) => (
  <span aria-hidden="true" className={`h-5 w-px shrink-0 bg-amber-900/25 ${className}`} />
)

/** One figure in the strip: an icon, a number, and a note on hover (or on a tap, on a phone). */
const Figure = ({
  icon,
  title,
  onClick,
  isOpen,
  children,
}: {
  icon: ReactNode
  title: string
  onClick: () => void
  isOpen?: boolean
  children: ReactNode
}) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-expanded={isOpen}
      className={`flex h-7 items-center gap-0.5 rounded px-0.5 font-sans text-[13px] max-sm:[&>svg]:h-3.5 max-sm:[&>svg]:w-3.5 sm:gap-1 sm:px-1 sm:text-sm font-bold whitespace-nowrap text-stone-800 tabular-nums hover:bg-amber-900/10 ${isOpen ? 'bg-amber-900/10' : ''}`}
    >
      {icon}
      <span className="flex items-center gap-0.5">{children}</span>
    </button>
  </li>
)

/** A thin line under the hold figure showing how full she is. */
const FillBar = ({ share }: { share: number }) => (
  <span className="absolute inset-x-0 -bottom-1 block h-[3px] rounded-full bg-amber-900/15">
    <span
      className="block h-full rounded-full bg-[#7a5a32]"
      style={{ width: `${Math.min(100, Math.round(share * 100))}%` }}
    />
  </span>
)

const OFFICER_ICON = { navigator: DividersIcon, merchant: ScalesIcon } as const satisfies Record<
  OfficerRole,
  (props: { className?: string }) => ReactNode
>

const OfficerMark = ({ role }: { role: OfficerRole }) => {
  const Mark = OFFICER_ICON[role]
  return <Mark className="h-3.5 w-3.5 opacity-80" />
}

const TIME_BUTTON =
  'flex h-7 min-w-7 items-center justify-center rounded border border-amber-900/40 px-1.5 text-sm leading-none text-stone-800 hover:bg-amber-900/10'

const nextSpeed = (speed: SailSpeed): SailSpeed =>
  SAIL_SPEEDS[(SAIL_SPEEDS.indexOf(speed) + 1) % SAIL_SPEEDS.length] ?? 1

/** Pause and the speed of days, small enough to sit beside the date on a phone. */
const TimeControls = ({ clock }: { clock: Clock }) => (
  <span className="flex items-center gap-1">
    <button
      type="button"
      onClick={clock.togglePause}
      aria-label={clock.isPaused ? 'Далі' : 'Пауза'}
      title={clock.isPaused ? 'Далі' : 'Пауза'}
      aria-pressed={clock.isPaused}
      className={`${TIME_BUTTON} ${clock.isPaused ? 'bg-amber-900/15' : ''}`}
    >
      {clock.isPaused ? '▶' : '❚❚'}
    </button>
    <button
      type="button"
      onClick={() => clock.setSpeed(nextSpeed(clock.speed))}
      aria-label={`Швидкість ×${clock.speed}`}
      title="Швидкість часу"
      className={`${TIME_BUTTON} font-sans tabular-nums`}
    >
      ×{clock.speed}
    </button>
  </span>
)

const isShortHanded = (game: GameState): boolean =>
  game.crew.sailors < SHIP_TYPES[game.ship.type].crew.min

const crewTitle = (game: GameState): string => {
  const { min, max } = SHIP_TYPES[game.ship.type].crew
  const officers = OFFICER_ROLES.flatMap((role) => {
    const officer = game.crew[role]
    return officer ? [`${OFFICERS[role].title}: ${officer.name}`] : []
  })
  const sick = game.crew.sick
  const abed = sick ? [`Хворих ${sick.count}, стануть до роботи за ${formatDays(sick.days)}`] : []
  return [`Матросів ${game.crew.sailors} з ${min}–${max}`, ...abed, ...officers].join('. ')
}
