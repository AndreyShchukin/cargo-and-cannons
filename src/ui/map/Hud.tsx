import { PORTS, type PortId } from '../../data/ports.ts'
import { cargoLoad } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { OFFICER_ROLES, OFFICERS, type OfficerRole } from '../../data/crew.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { DayClock } from './DayClock.tsx'
import { freePoints, levelOf } from '../../engine/career.ts'
import { SAIL_SPEEDS, type SailSpeed } from '../useGame.ts'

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

const ITEM = 'flex items-baseline gap-1.5 whitespace-nowrap'
const LABEL = 'text-xs uppercase tracking-wide text-stone-500'

/** The strip along the top of the map: the date, the purse, the hold and the port. */
export const Hud = ({
  game,
  portId,
  isHoldOpen,
  onToggleHold,
  isCaptainOpen,
  onToggleCaptain,
  isLedgerOpen,
  onToggleLedger,
  onOpenPort,
  clock,
  hour,
}: HudProps) => {
  const { player } = game
  return (
    <header
      className={`${PARCHMENT_CARD} absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 font-serif`}
    >
      <button
        type="button"
        onClick={onToggleCaptain}
        aria-expanded={isCaptainOpen}
        className={`${ITEM} max-w-[13rem] items-center font-serif`}
        title={`Капітан ${game.captain.name}, ${SHIP_TYPES[game.ship.type].name.toLowerCase()} «${game.captain.shipName}». Рівень і навички`}
      >
        <span className="truncate text-lg font-semibold text-[#5a3a1c] italic">
          «{game.captain.shipName}»
        </span>
        <span className="rounded border border-amber-900/30 bg-[#efe1bd] px-1 font-sans text-xs font-semibold text-[#5a3a1c] tabular-nums">
          {levelOf(game.career)}
          {freePoints(game.career) > 0 ? '+' : ''}
        </span>
      </button>
      <p className={ITEM}>
        <span className={LABEL}>День</span>
        <span key={game.day} className="hud-day-turn text-lg font-bold tabular-nums">
          {game.day}
        </span>
        <DayClock hour={hour} />
        {game.voyage ? (
          <TimeControls clock={clock} />
        ) : (
          <span
            className="self-center text-xs text-stone-500 italic"
            title="Час іде лише в плаванні. Поки корабель стоїть, світ чекає на тебе."
          >
            час стоїть
          </span>
        )}
      </p>
      <button
        type="button"
        onClick={onToggleLedger}
        aria-expanded={isLedgerOpen}
        className={`${ITEM} rounded px-1 hover:bg-amber-900/10`}
        title="Рахункова книга: звідки прийшли гроші й куди пішли"
      >
        <span className={LABEL}>Гаманець</span>
        <span className="text-lg font-bold text-amber-900 tabular-nums">
          {formatDucats(player.gold)}
        </span>
      </button>
      <button
        type="button"
        onClick={onToggleHold}
        aria-expanded={isHoldOpen}
        className={`${ITEM} rounded px-1 hover:bg-amber-900/10`}
      >
        <span className={LABEL}>Трюм</span>
        <span className="text-lg font-bold tabular-nums">
          {formatAmount(cargoLoad(player))}/{formatAmount(player.holdCapacity)}
        </span>
      </button>
      <p className={ITEM} title={crewTitle(game)}>
        <span className={LABEL}>Команда</span>
        <span className={`text-lg font-bold tabular-nums ${isShortHanded(game) ? LOSS_TEXT : ''}`}>
          {game.crew.sailors}
        </span>
        {OFFICER_ROLES.map((role) =>
          game.crew[role] ? (
            <span key={role} className="text-xs text-stone-600">
              {OFFICER_MARK[role]}
            </span>
          ) : null,
        )}
      </p>
      {portId && (
        <button type="button" onClick={onOpenPort} className={`${SEAL_BUTTON} px-3! py-1! text-sm`}>
          ⚓ {PORTS[portId].name}: зайти в порт
        </button>
      )}
    </header>
  )
}

const TIME_BUTTON =
  'flex h-7 min-w-7 items-center justify-center rounded border border-amber-900/40 px-1.5 text-sm leading-none text-stone-800 hover:bg-amber-900/10'

const nextSpeed = (speed: SailSpeed): SailSpeed =>
  SAIL_SPEEDS[(SAIL_SPEEDS.indexOf(speed) + 1) % SAIL_SPEEDS.length] ?? 1

/** Pause and the speed of days, small enough to sit beside the date on a phone. */
const TimeControls = ({ clock }: { clock: Clock }) => (
  <span className="ml-1 flex items-center gap-1 self-center">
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

/** Short marks for the officers aboard, beside the crew count. */
const OFFICER_MARK = { navigator: 'штурм.', merchant: 'купець' } as const satisfies Record<
  OfficerRole,
  string
>

const isShortHanded = (game: GameState): boolean =>
  game.crew.sailors < SHIP_TYPES[game.ship.type].crew.min

const crewTitle = (game: GameState): string => {
  const { min, max } = SHIP_TYPES[game.ship.type].crew
  const officers = OFFICER_ROLES.flatMap((role) => {
    const officer = game.crew[role]
    return officer ? [`${OFFICERS[role].title}: ${officer.name}`] : []
  })
  return [`Матросів ${game.crew.sailors} з ${min}–${max}`, ...officers].join('. ')
}
