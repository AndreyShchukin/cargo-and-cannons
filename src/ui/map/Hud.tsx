import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PORTS, type PortId } from '../../data/ports.ts'
import { OFFICER_ROLES, type OfficerRole } from '../../data/crew.ts'
import type { GameState } from '../../state/game.ts'
import { OCEAN_SPEED, type SailSpeed } from '../useGame.ts'
import { LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { DayClock } from './DayClock.tsx'
import {
  captainOf,
  destinationText,
  hudLayoutFor,
  portHint,
  purseOf,
  shipVitals,
  type Captain,
  type HudLayout,
  type Purse,
  type PurseFigure,
  type Vital,
  type VitalId,
} from './hudModel.ts'
import { HudTooltip } from './HudTooltip.tsx'
import { toneText } from './tone.ts'
import { useHudHints, type HintFor, type HintProps } from './useHudHints.ts'
import {
  AnchorIcon,
  BreadIcon,
  CannonIcon,
  CaskIcon,
  ChestIcon,
  CoinIcon,
  DividersIcon,
  FleetIcon,
  HullIcon,
  MedicineIcon,
  PennantIcon,
  SailorIcon,
  ScalesIcon,
  ScrollIcon,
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
  isErrandsOpen: boolean
  onToggleErrands: () => void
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
  /** Speeds open here: ×8 only on the open ocean. */
  speeds: readonly SailSpeed[]
  setSpeed: (speed: SailSpeed) => void
}

/** A figure that opens a card: what it does on a press and whether its card is up. */
type Toggle = { onClick: () => void; isOpen: boolean }

/** Everything the plates share, worked out once per render. */
type Parts = HudProps & {
  captain: Captain
  vitals: Vital[]
  purse: Purse
  hintFor: HintFor
  vitalToggle: Partial<Record<VitalId, Toggle>>
}

const PLATE = `${PARCHMENT_CARD} font-serif`

/**
 * The plates over the map, grouped by what they are about: the ship (her name, the captain's
 * level and six figures), time and place (the day, the clock, the port), and the purse (money,
 * holdings, errands). On a wide screen each group has a plate of its own; on a phone they
 * fold into one plate across the top.
 */
export const Hud = (props: HudProps) => {
  const layout = useHudLayout()
  const rootRef = usePlateEdges(layout)
  const { shown, hintFor } = useHudHints()
  const { game } = props
  const parts: Parts = {
    ...props,
    captain: captainOf(game),
    vitals: shipVitals(game),
    purse: purseOf(game),
    hintFor,
    vitalToggle: {
      hold: { onClick: props.onToggleHold, isOpen: props.isHoldOpen },
      crew: { onClick: props.onToggleCrew, isOpen: props.isCrewOpen },
    },
  }

  return (
    <header ref={rootRef} className="contents">
      {layout === 'wide' && <WideHud parts={parts} />}
      {layout === 'split' && <SplitHud parts={parts} />}
      {layout === 'stacked' && <StackedHud parts={parts} />}
      {layout === 'strip' && <StripHud parts={parts} />}
      <HudTooltip shown={shown} />
    </header>
  )
}

/** Desktop and a tablet on its side: three plates along the top. */
const WideHud = ({ parts }: { parts: Parts }) => (
  <>
    <ShipPlate parts={parts} />
    <section
      data-hud-side="right"
      aria-label="Час і місце"
      className={`${PLATE} absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-3 px-3 py-1.5`}
    >
      <TimeGroup parts={parts} />
      <PlaceGroup parts={parts} />
    </section>
    <section
      data-hud-side="right"
      aria-label="Казна"
      className={`${PLATE} absolute top-3 right-3 flex w-60 flex-col gap-1.5 px-3 py-2`}
    >
      <PurseFull parts={parts} />
    </section>
  </>
)

/** A tablet held upright: the ship on the left, time and purse together on the right. */
const SplitHud = ({ parts }: { parts: Parts }) => (
  <>
    <ShipPlate parts={parts} />
    <section
      data-hud-side="right"
      aria-label="Час, місце й казна"
      className={`${PLATE} absolute top-3 right-3 flex w-[min(20rem,calc(100%-21rem))] flex-col gap-2 px-3 py-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <TimeGroup parts={parts} />
      </div>
      <PlaceGroup parts={parts} isFullWidth />
      <Rule />
      <PurseFull parts={parts} />
    </section>
  </>
)

/** The ship's plate on wide screens: her name and level, then six labelled figures. */
const ShipPlate = ({ parts }: { parts: Parts }) => (
  <section
    data-hud-side="left"
    aria-label="Корабель"
    className={`${PLATE} absolute top-3 left-3 flex w-76 flex-col gap-1.5 px-2 py-2`}
  >
    <Identity parts={parts} isFull />
    <Rule />
    <ul className="grid grid-cols-2 gap-x-1 gap-y-0.5">
      {parts.vitals.map((vital) => (
        <li key={vital.id}>
          <VitalFull vital={vital} parts={parts} />
        </li>
      ))}
    </ul>
  </section>
)

/** A phone held upright: one plate of three rows — name and time, purse and port, figures. */
const StackedHud = ({ parts }: { parts: Parts }) => (
  <section
    data-hud-side="both"
    aria-label="Корабель, час і казна"
    className={`${PLATE} absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 left-2 flex flex-col gap-1 px-1.5 pt-1 pb-0.5`}
  >
    <div className="flex min-w-0 items-center gap-2">
      <Identity parts={parts} />
      <span className="ml-auto flex shrink-0 items-center gap-1.5">
        <TimeGroup parts={parts} isCompact />
      </span>
    </div>
    <div className="flex min-w-0 items-center gap-0.5">
      <PurseCompact parts={parts} />
      <span className="ml-auto shrink-0">
        <PlaceGroup parts={parts} isCompact />
      </span>
    </div>
    <ul className="-mx-0.5 grid grid-cols-6 border-t border-amber-900/20">
      {parts.vitals.map((vital) => (
        <li key={vital.id}>
          <VitalChip vital={vital} parts={parts} isColumn />
        </li>
      ))}
    </ul>
  </section>
)

/** A phone on its side: one low row, so the map keeps its height. */
const StripHud = ({ parts }: { parts: Parts }) => (
  <section
    data-hud-side="both"
    aria-label="Корабель, час і казна"
    className={`${PLATE} absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] left-[max(0.5rem,env(safe-area-inset-left))] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-1.5 py-1`}
  >
    <span className="flex max-w-32 min-w-0 shrink">
      <Identity parts={parts} />
    </span>
    <Divider />
    <ul className="flex items-center gap-0.5">
      {parts.vitals.map((vital) => (
        <li key={vital.id}>
          <VitalChip vital={vital} parts={parts} />
        </li>
      ))}
    </ul>
    <span className="ml-auto flex items-center gap-1.5">
      <TimeGroup parts={parts} isCompact />
      <Divider />
      <PurseCompact parts={parts} />
      {/* Under way the course is in the sea panel below; the row keeps its room for the clock. */}
      {parts.portId && <PlaceGroup parts={parts} isCompact />}
    </span>
  </section>
)

/** The ship's name and the captain's level; a press opens the skills. */
const Identity = ({ parts, isFull = false }: { parts: Parts; isFull?: boolean }) => {
  const { captain, hintFor, onToggleCaptain, isCaptainOpen } = parts
  return (
    <button
      type="button"
      onClick={onToggleCaptain}
      aria-expanded={isCaptainOpen}
      {...hintFor(captain.hint)}
      className={`flex min-w-0 flex-col items-stretch rounded px-1 text-left select-none hover:bg-amber-900/10 ${isCaptainOpen ? 'bg-amber-900/10' : ''} ${isFull ? 'py-0.5' : 'min-h-8 justify-center'}`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          className={`truncate font-semibold text-[#5a3a1c] italic ${isFull ? 'text-lg' : 'text-base'}`}
        >
          «{captain.shipName}»
        </span>
        <LevelBadge captain={captain} />
      </span>
      {isFull && (
        <>
          <span className="truncate font-sans text-xs text-stone-600">{captain.subtitle}</span>
          <Bar share={captain.xpShare} className="mt-1" tone="gold" />
        </>
      )}
    </button>
  )
}

const LevelBadge = ({ captain }: { captain: Captain }) => (
  <span
    className={`shrink-0 rounded border px-1 font-sans text-xs font-semibold tabular-nums ${captain.hasFreePoints ? 'border-amber-900 bg-amber-800 text-amber-50' : 'border-amber-900/30 bg-[#efe1bd] text-[#5a3a1c]'}`}
  >
    {captain.level}
    {captain.hasFreePoints ? '+' : ''}
  </span>
)

const VITAL_ICON = {
  hold: CaskIcon,
  hull: HullIcon,
  guns: CannonIcon,
  food: BreadIcon,
  medicine: MedicineIcon,
  crew: SailorIcon,
} as const satisfies Record<VitalId, (props: { className?: string }) => ReactNode>

/** Figures with no card of their own show their hint on a plain tap. */
const vitalHint = (vital: Vital, parts: Parts): HintProps =>
  parts.hintFor(vital.hint, { tapShows: parts.vitalToggle[vital.id] === undefined })

/** A labelled figure on the ship's plate: name, number, what follows it, and a bar. */
const VitalFull = ({ vital, parts }: { vital: Vital; parts: Parts }) => {
  const Icon = VITAL_ICON[vital.id]
  const toggle = parts.vitalToggle[vital.id]
  return (
    <button
      type="button"
      onClick={toggle?.onClick}
      aria-expanded={toggle?.isOpen}
      {...vitalHint(vital, parts)}
      className={`flex w-full flex-col gap-0.5 rounded px-1.5 py-1 text-left select-none [-webkit-touch-callout:none] hover:bg-amber-900/10 ${toggle?.isOpen ? 'bg-amber-900/10' : ''}`}
    >
      <span className="flex items-center gap-1.5">
        <Icon className="h-4 w-4" />
        <span className="font-sans text-[11px] font-semibold tracking-wide text-stone-600 uppercase">
          {vital.label}
        </span>
      </span>
      <span className="flex min-w-0 items-baseline gap-1 font-sans whitespace-nowrap tabular-nums">
        <span className={`text-base font-bold ${vital.alert ? LOSS_TEXT : 'text-stone-900'}`}>
          {vital.value}
        </span>
        <span className={`truncate text-xs ${vital.alert ? LOSS_TEXT : 'text-stone-500'}`}>
          {vital.alert ?? vital.detail}
        </span>
        {vital.id === 'crew' && <OfficerMarks game={parts.game} />}
      </span>
      {vital.share !== undefined && (
        <Bar share={vital.share} tone={vital.alert ? 'loss' : 'ink'} />
      )}
    </button>
  )
}

/** A figure with only its icon and number, for a phone; the hint carries the rest. */
const VitalChip = ({
  vital,
  parts,
  isColumn = false,
}: {
  vital: Vital
  parts: Parts
  isColumn?: boolean
}) => {
  const Icon = VITAL_ICON[vital.id]
  const toggle = parts.vitalToggle[vital.id]
  return (
    <button
      type="button"
      onClick={toggle?.onClick}
      aria-expanded={toggle?.isOpen}
      {...vitalHint(vital, parts)}
      className={`flex flex-col items-center justify-center gap-0.5 rounded font-sans select-none [-webkit-touch-callout:none] hover:bg-amber-900/10 ${toggle?.isOpen ? 'bg-amber-900/10' : ''} ${isColumn ? 'h-11 w-full' : 'h-9 px-0.5'}`}
    >
      <span className="flex items-center gap-0.5">
        <Icon className="h-3.5 w-3.5" />
        <span
          className={`text-[13px] font-bold whitespace-nowrap tabular-nums ${vital.alert ? LOSS_TEXT : 'text-stone-800'}`}
        >
          {vital.value}
          {vital.alert && <span aria-hidden="true">!</span>}
        </span>
      </span>
      {vital.share !== undefined ? (
        <Bar
          share={vital.share}
          tone={vital.alert ? 'loss' : 'ink'}
          className={isColumn ? 'w-9' : 'w-full'}
        />
      ) : (
        <span className="h-[3px]" />
      )}
    </button>
  )
}

const OFFICER_ICON = { navigator: DividersIcon, merchant: ScalesIcon } as const satisfies Record<
  OfficerRole,
  (props: { className?: string }) => ReactNode
>

const OfficerMarks = ({ game }: { game: GameState }) => (
  <span className="flex items-center gap-0.5 self-center">
    {OFFICER_ROLES.map((role) => {
      if (!game.crew[role]) return null
      const Mark = OFFICER_ICON[role]
      return <Mark key={role} className="h-3.5 w-3.5 opacity-80" />
    })}
  </span>
)

/** The day, the hour, and while under way the pause and the speed of days. */
const TimeGroup = ({ parts, isCompact = false }: { parts: Parts; isCompact?: boolean }) => {
  const { game, hintFor, clock, hour } = parts
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span
        key={game.day}
        tabIndex={0}
        className="hud-day-turn rounded font-sans text-sm font-bold whitespace-nowrap text-stone-900 tabular-nums"
        {...hintFor(
          {
            title: `День ${game.day}`,
            rows: [],
            note: game.voyage
              ? 'Дні минають, поки корабель у плаванні'
              : 'Час іде лише в плаванні. Поки корабель стоїть, світ чекає на тебе',
          },
          { tapShows: true },
        )}
      >
        {!isCompact && <span className="font-serif text-xs font-normal text-stone-500">День </span>}
        {isCompact && <span className="font-serif text-xs font-normal text-stone-500">Д. </span>}
        {game.day}
      </span>
      <DayClock hour={hour} />
      {game.voyage ? (
        <TimeControls clock={clock} hintFor={hintFor} />
      ) : (
        <button
          type="button"
          className="flex h-8 w-6 items-center justify-center text-stone-500"
          {...hintFor(
            {
              title: 'Час стоїть',
              rows: [],
              note: 'Час іде лише в плаванні. Поки корабель стоїть, світ чекає на тебе',
            },
            { tapShows: true },
          )}
        >
          <HourglassIcon />
        </button>
      )}
    </span>
  )
}

const HourglassIcon = () => (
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
)

const TIME_BUTTON =
  'flex h-8 min-w-8 items-center justify-center rounded border border-amber-900/40 px-1.5 text-sm leading-none text-stone-800 hover:bg-amber-900/10'

const nextSpeed = (speed: SailSpeed, speeds: readonly SailSpeed[]): SailSpeed =>
  speeds[(speeds.indexOf(speed) + 1) % speeds.length] ?? 1

const speedNote = (speeds: readonly SailSpeed[]): string => {
  const list = speeds.map((speed) => `×${speed}`).join(', ')
  return speeds.includes(OCEAN_SPEED)
    ? `Натисни, щоб змінити: ${list}. ×${OCEAN_SPEED} лише у відкритому океані.`
    : `Натисни, щоб змінити: ${list}. У відкритому океані буде ще ×${OCEAN_SPEED}.`
}

/** Pause and the speed of days, small enough to sit beside the date on a phone. */
const TimeControls = ({ clock, hintFor }: { clock: Clock; hintFor: HintFor }) => (
  <span className="flex items-center gap-1">
    <button
      type="button"
      onClick={clock.togglePause}
      {...hintFor({ title: clock.isPaused ? 'Далі' : 'Пауза', rows: [] })}
      aria-pressed={clock.isPaused}
      className={`${TIME_BUTTON} ${clock.isPaused ? 'bg-amber-900/15' : ''}`}
    >
      {clock.isPaused ? '▶' : '❚❚'}
    </button>
    <button
      type="button"
      onClick={() => clock.setSpeed(nextSpeed(clock.speed, clock.speeds))}
      {...hintFor({
        title: `Швидкість часу ×${clock.speed}`,
        rows: [],
        note: speedNote(clock.speeds),
      })}
      className={`${TIME_BUTTON} font-sans tabular-nums`}
    >
      ×{clock.speed}
    </button>
  </span>
)

/** Where the ship is: in port a press goes ashore (the screen's main action), at sea where she sails. */
const PlaceGroup = ({
  parts,
  isCompact = false,
  isFullWidth = false,
}: {
  parts: Parts
  isCompact?: boolean
  isFullWidth?: boolean
}) => {
  const { game, portId, hintFor, onOpenPort } = parts
  if (portId)
    return (
      <button
        type="button"
        onClick={onOpenPort}
        {...hintFor(portHint(portId))}
        className={`${SEAL_BUTTON} flex shrink-0 items-center justify-center gap-1.5 px-3! py-1! text-sm whitespace-nowrap min-h-8 ${isFullWidth ? 'w-full' : ''}`}
      >
        <AnchorIcon className="h-3.5 w-3.5" />
        {isCompact ? PORTS[portId].name : `Зайти в ${PORTS[portId].name}`}
      </button>
    )
  const text = game.voyage ? `⛵\uFE0E ${destinationText(game.voyage.destination)}` : '⚓\uFE0E На якорі'
  return (
    <span
      tabIndex={0}
      {...hintFor(
        {
          title: game.voyage ? 'У плаванні' : 'На якорі у відкритому морі',
          rows: game.voyage ? [{ label: 'Курс', value: destinationText(game.voyage.destination) }] : [],
          note: 'Натисни на карту, щоб змінити курс',
        },
        { tapShows: true },
      )}
      className={`flex min-h-8 items-center truncate rounded px-1.5 text-sm text-stone-700 italic ${isCompact ? 'max-w-32' : ''}`}
    >
      {text}
    </span>
  )
}

/** The purse on wide screens: the money large, and labelled buttons for holdings and errands. */
const PurseFull = ({ parts }: { parts: Parts }) => {
  const { purse, hintFor } = parts
  return (
    <>
      <div className="flex items-stretch gap-1">
        <PurseButton
          hint={hintFor(purse.gold.hint)}
          toggle={{ onClick: parts.onToggleLedger, isOpen: parts.isLedgerOpen }}
          className="flex-1"
        >
          <CoinIcon className="h-5 w-5" />
          <span className="flex flex-col items-start leading-tight">
            <span className="font-sans text-[11px] font-semibold tracking-wide text-stone-600 uppercase">
              Гаманець
            </span>
            <span className="font-sans text-lg font-bold text-amber-900 tabular-nums">
              {purse.gold.value}
            </span>
          </span>
        </PurseButton>
        <PurseButton
          hint={hintFor(purse.net.hint)}
          toggle={{ onClick: parts.onToggleHoldings, isOpen: parts.isHoldingsOpen && !parts.isCrewOpen }}
        >
          <ChestIcon className="h-4 w-4" />
          <span className="flex flex-col items-start leading-tight">
            <span className="font-sans text-[11px] font-semibold tracking-wide text-stone-600 uppercase">
              За день
            </span>
            <span className={`font-sans text-sm font-bold tabular-nums ${toneText(purse.net.tone)}`}>
              {purse.net.value}
            </span>
          </span>
        </PurseButton>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <AffairChip
          icon={<ScrollIcon />}
          label="Доручення"
          figure={purse.errands}
          hint={hintFor(purse.errands.hint)}
          toggle={{ onClick: parts.onToggleErrands, isOpen: parts.isErrandsOpen }}
        />
        {purse.fleet && (
          <AffairChip
            icon={<FleetIcon />}
            label="Флот"
            figure={purse.fleet}
            hint={hintFor(purse.fleet.hint)}
            toggle={{ onClick: parts.onToggleConvoys, isOpen: parts.isConvoysOpen }}
          />
        )}
        {purse.wanted && (
          <AffairChip
            icon={<PennantIcon />}
            label="Розшук, дн."
            figure={purse.wanted}
            hint={hintFor(purse.wanted.hint, { tapShows: true })}
          />
        )}
      </div>
    </>
  )
}

/** The purse on a phone: icons and numbers in a row, each opening the same card. */
const PurseCompact = ({ parts }: { parts: Parts }) => {
  const { purse, hintFor } = parts
  const items: {
    key: string
    icon: ReactNode
    figure: PurseFigure
    toggle?: Toggle | undefined
    tapShows?: boolean | undefined
  }[] = [
    {
      key: 'gold',
      icon: <CoinIcon className="h-4 w-4" />,
      figure: purse.gold,
      toggle: { onClick: parts.onToggleLedger, isOpen: parts.isLedgerOpen },
    },
    {
      key: 'net',
      icon: <ChestIcon className="h-3.5 w-3.5" />,
      figure: purse.net,
      toggle: {
        onClick: parts.onToggleHoldings,
        isOpen: parts.isHoldingsOpen && !parts.isCrewOpen,
      },
    },
    {
      key: 'errands',
      icon: <ScrollIcon className="h-3.5 w-3.5" />,
      figure: purse.errands,
      toggle: { onClick: parts.onToggleErrands, isOpen: parts.isErrandsOpen },
    },
    ...(purse.fleet
      ? [
          {
            key: 'fleet',
            icon: <FleetIcon className="h-3.5 w-3.5" />,
            figure: purse.fleet,
            toggle: { onClick: parts.onToggleConvoys, isOpen: parts.isConvoysOpen },
          },
        ]
      : []),
    ...(purse.wanted
      ? [
          {
            key: 'wanted',
            icon: <PennantIcon className="h-3.5 w-3.5" />,
            figure: purse.wanted,
            tapShows: true,
          },
        ]
      : []),
  ]
  return (
    <span className="flex min-w-0 items-center">
      {items.map(({ key, icon, figure, toggle, tapShows }) => (
        <PurseButton
          key={key}
          hint={hintFor(figure.hint, { tapShows })}
          toggle={toggle}
          className="h-8"
        >
          {icon}
          <span
            className={`font-sans text-[13px] font-bold tabular-nums ${key === 'gold' ? 'text-amber-900' : toneText(figure.tone)}`}
          >
            {figure.value}
          </span>
        </PurseButton>
      ))}
    </span>
  )
}

const PurseButton = ({
  hint,
  toggle,
  className = '',
  children,
}: {
  hint: HintProps
  toggle?: Toggle | undefined
  className?: string
  children: ReactNode
}) => (
  <button
    type="button"
    onClick={toggle?.onClick}
    aria-expanded={toggle?.isOpen}
    {...hint}
    className={`flex items-center gap-1 rounded px-1 whitespace-nowrap select-none [-webkit-touch-callout:none] hover:bg-amber-900/10 ${toggle?.isOpen ? 'bg-amber-900/10' : ''} ${className}`}
  >
    {children}
  </button>
)

/** An errand, the fleet or the hunt as a small labelled tag under the money. */
const AffairChip = ({
  icon,
  label,
  figure,
  hint,
  toggle,
}: {
  icon: ReactNode
  label: string
  figure: PurseFigure
  hint: HintProps
  toggle?: Toggle | undefined
}) => (
  <button
    type="button"
    onClick={toggle?.onClick}
    aria-expanded={toggle?.isOpen}
    {...hint}
    className={`flex h-7 items-center gap-1 rounded border border-amber-900/25 bg-[#fbf5e4]/60 px-1.5 font-sans text-xs select-none [-webkit-touch-callout:none] hover:bg-amber-900/10 ${toggle?.isOpen ? 'bg-amber-900/15' : ''}`}
  >
    {icon}
    <span className="text-stone-600">{label}</span>
    <span className={`font-bold tabular-nums ${toneText(figure.tone)}`}>{figure.value}</span>
  </button>
)

type BarTone = 'ink' | 'loss' | 'gold'

const BAR_FILL = {
  ink: 'bg-[#7a5a32]',
  loss: 'bg-[#8a3a1e]',
  gold: 'bg-[#b7791f]',
} as const satisfies Record<BarTone, string>

/** A thin line showing how full something is. */
const Bar = ({
  share,
  tone = 'ink',
  className = '',
}: {
  share: number
  tone?: BarTone
  className?: string
}) => (
  <span className={`block h-[3px] overflow-hidden rounded-full bg-amber-900/15 ${className}`}>
    <span
      className={`block h-full rounded-full ${BAR_FILL[tone]}`}
      style={{ width: `${Math.min(100, Math.max(0, Math.round(share * 100)))}%` }}
    />
  </span>
)

const Rule = () => <span aria-hidden="true" className="block h-px bg-amber-900/20" />

const Divider = () => (
  <span aria-hidden="true" className="h-5 w-px shrink-0 bg-amber-900/25" />
)

/** Which arrangement fits the window now; turning the phone re-lays the plates, nothing else. */
const useHudLayout = (): HudLayout => {
  const [layout, setLayout] = useState<HudLayout>(() =>
    hudLayoutFor(window.innerWidth, window.innerHeight),
  )
  useEffect(() => {
    const update = () => setLayout(hudLayoutFor(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return layout
}

/**
 * Keeps CSS variables at the plates' lower edges, so the cards that open under them sit
 * just below: --hud-left-bottom (the ship's side), --hud-right-bottom (the purse's side),
 * and --hud-bottom, the lowest of all.
 */
const usePlateEdges = (layout: HudLayout) => {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const header = ref.current
    if (!header) return
    const plates = [...header.querySelectorAll<HTMLElement>('[data-hud-side]')]
    const root = document.documentElement
    const update = () => {
      const edge = (side: string) =>
        Math.max(
          0,
          ...plates
            .filter((plate) => plate.dataset.hudSide === side || plate.dataset.hudSide === 'both')
            .map((plate) => plate.getBoundingClientRect().bottom),
        )
      const left = edge('left')
      const right = edge('right')
      root.style.setProperty('--hud-left-bottom', `${left}px`)
      root.style.setProperty('--hud-right-bottom', `${right}px`)
      root.style.setProperty('--hud-bottom', `${Math.max(left, right)}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    for (const plate of plates) observer.observe(plate)
    return () => {
      observer.disconnect()
      for (const name of ['--hud-left-bottom', '--hud-right-bottom', '--hud-bottom'])
        root.style.removeProperty(name)
    }
  }, [layout])
  return ref
}
