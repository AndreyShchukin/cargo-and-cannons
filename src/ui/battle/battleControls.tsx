import type { PointerEvent, ReactNode } from 'react'
import { SAIL_LEVELS, type ShotKind } from '../../data/liveBattle.ts'
import type { Broadside } from '../../engine/liveBattle.ts'
import { formatAmount } from '../format.ts'
import { GAIN_TEXT, PARCHMENT_CARD } from '../theme.ts'
import { SHOT_NAMES } from './helmsman.ts'

/** The helm, sails, guns and panels every battle at sea shares: against ships and against the Kraken. */

type ShipPanelProps = {
  title: string
  hull: number
  maxHull: number
  sailors: number
  rigging: number
  extra?: string | undefined
  /** The shot the foe has loaded, shown beside her name. */
  shot?: ShotKind
  /** Seconds until each broadside is loaded again. */
  reload: Record<Broadside, number | undefined>
  isFoe?: boolean
}

export const ShipPanel = ({
  title,
  hull,
  maxHull,
  sailors,
  rigging,
  extra,
  shot,
  reload,
  isFoe,
}: ShipPanelProps) => (
  <div
    className={`${PARCHMENT_CARD} flex w-[min(11rem,36vw)] flex-col gap-1 px-2 py-1.5 ${isFoe ? 'text-right' : ''}`}
  >
    <p
      className={`flex items-center gap-1 text-sm font-semibold text-stone-900 ${isFoe ? 'justify-end' : ''}`}
    >
      <span className="truncate">{title}</span>
      {shot && (
        <span className="shrink-0 text-[#8a3a1e]" title={`Заряджають: ${SHOT_NAMES[shot]}`}>
          <ShotIcon kind={shot} small />
        </span>
      )}
    </p>
    <span className="h-2 overflow-hidden rounded-full bg-stone-300/80">
      <span
        className={`block h-full rounded-full ${isFoe ? 'ml-auto bg-[#8a3a1e]' : 'bg-[#7a4a22]'}`}
        style={{ width: `${Math.max(0, Math.round((hull / maxHull) * 100))}%` }}
      />
    </span>
    <p
      className={`flex flex-wrap gap-x-2 font-sans text-xs text-stone-600 tabular-nums ${isFoe ? 'justify-end' : ''}`}
    >
      <span className="whitespace-nowrap">Корпус {formatAmount(Math.round(hull))}</span>
      <span className="whitespace-nowrap">Команда {sailors}</span>
      <span className="whitespace-nowrap">Вітрила {Math.round(rigging * 100)}%</span>
      <ReloadLine reload={reload} />
      {extra && <span className="whitespace-nowrap">{extra}</span>}
    </p>
  </div>
)

/** The wind as it stands to our bow (the bow is always up), with the old name for it. */
export const WindRose = ({ windFrom, name }: { windFrom: number; name: string }) => (
  <div className={`${PARCHMENT_CARD} flex shrink-0 flex-col items-center px-2 py-1`}>
    <svg viewBox="-20 -20 40 40" className="h-11 w-11" aria-hidden="true">
      <circle r="17" fill="none" stroke="#7a5a32" strokeWidth="1" />
      <path d="M0 -17 V -13 M17 0 H 13 M0 17 V 13 M-17 0 H -13" stroke="#7a5a32" strokeWidth="1" />
      <path d="M0 -6 L 3 5 L 0 3 L -3 5 Z" fill="#5a3a1c" />
      {/* The wind arrow comes in from where the wind blows, pointing the way it goes. */}
      <g transform={`rotate(${(windFrom * 180) / Math.PI})`}>
        <path
          d="M0 -18 V -8 M -3.5 -11.5 L 0 -7.5 L 3.5 -11.5"
          stroke="#3f5a66"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
    <span className="font-sans text-[11px] whitespace-nowrap text-stone-700">{name}</span>
  </div>
)

type ControlButtonProps = {
  label: string
  children: ReactNode
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onContextMenu: (event: { preventDefault: () => void }) => void
}

const ROUND_BUTTON =
  'flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-950/70 bg-[#f4e9cc]/90 text-stone-800 shadow-lg shadow-black/30 active:scale-95 active:bg-[#e8d6a8] sm:h-14 sm:w-14'

export const ControlButton = ({ label, children, ...handlers }: ControlButtonProps) => (
  <button type="button" aria-label={label} className={ROUND_BUTTON} {...handlers}>
    {children}
  </button>
)

type SailControlProps = { level: number; onChange: (by: number) => void }

/** Furled, half sail, full sail: two small buttons and the sails drawn between them. */
export const SailControl = ({ level, onChange }: SailControlProps) => (
  <div
    className={`${PARCHMENT_CARD} flex items-center gap-0.5 rounded-full px-1 py-0.5`}
    aria-label="Вітрила"
  >
    <button
      type="button"
      onClick={() => onChange(-1)}
      disabled={level === 0}
      aria-label="Прибрати вітрила"
      className="flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none text-stone-800 active:bg-[#e8d6a8] disabled:opacity-30"
    >
      −
    </button>
    <SailIcon level={level} />
    <button
      type="button"
      onClick={() => onChange(1)}
      disabled={level === SAIL_LEVELS.length - 1}
      aria-label="Додати вітрил"
      className="flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none text-stone-800 active:bg-[#e8d6a8] disabled:opacity-30"
    >
      +
    </button>
  </div>
)

type FireButtonProps = {
  side: Broadside
  /** Seconds until loaded. */
  seconds: number | undefined
  /** Share of the reload still to go: 0 when the guns are ready. */
  reload: number
  aimed: boolean
  guns: number
  onFire: () => void
}

export const FireButton = ({ side, seconds, reload, aimed, guns, onFire }: FireButtonProps) => {
  const ready = reload === 0 && guns > 0
  const done = Math.round((1 - reload) * 360)
  return (
    <button
      type="button"
      onPointerDown={(event) => {
        event.preventDefault()
        onFire()
      }}
      disabled={guns === 0}
      aria-label={side === 'port' ? 'Залп лівим бортом' : 'Залп правим бортом'}
      className={`relative flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-lg shadow-black/30 active:scale-95 disabled:opacity-40 sm:h-14 sm:w-14 ${
        ready && aimed
          ? 'border-amber-200 bg-[#5a3a1c] text-amber-100'
          : ready
            ? 'border-amber-950/70 bg-[#7a4a22] text-amber-50'
            : 'border-amber-950/40 bg-stone-600/80 text-stone-200'
      }`}
      style={
        ready
          ? undefined
          : {
              backgroundImage: `conic-gradient(rgba(244,233,204,0.45) ${done}deg, transparent ${done}deg)`,
            }
      }
    >
      {ready || !seconds ? (
        <CannonIcon flip={side === 'port'} />
      ) : (
        <span className="font-sans text-xl font-semibold tabular-nums">{Math.ceil(seconds)}</span>
      )}
      <span className="absolute -bottom-1 rounded-full bg-[#f4e9cc] px-1.5 font-sans text-[11px] font-semibold text-stone-800 tabular-nums">
        {guns}
      </span>
    </button>
  )
}

export const HelmIcon = ({ flip }: { flip?: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
    <g
      transform={flip ? 'translate(24 0) scale(-1 1)' : undefined}
      fill="none"
      stroke="#3d2410"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 18 A 9 9 0 0 1 17 6" />
      <path d="M13 4.5 L 17.5 6 L 16 10.5" />
      <circle cx="12" cy="15" r="2.5" />
    </g>
  </svg>
)

const CannonIcon = ({ flip }: { flip?: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
    <g transform={flip ? 'translate(24 0) scale(-1 1)' : undefined}>
      <path d="M3 10 h11 l3 -1.5 v7 l-3 -1.5 h-11 z" fill="currentColor" />
      <circle cx="7" cy="17" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="21" cy="12" r="1.6" fill="currentColor" />
    </g>
  </svg>
)

const SailIcon = ({ level }: { level: number }) => {
  const belly = [1, 4, 7][level] ?? 7
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
      <path d="M12 3 V 21" stroke="#3d2410" strokeWidth="1.6" />
      <path d="M6 5 H 18 M6 15 H 18" stroke="#3d2410" strokeWidth="1.4" />
      {level > 0 && (
        <path
          d={`M6 5 Q ${12} ${5 + belly} 6 ${5 + belly * 1.4} H 18 Q 12 ${5 + belly} 18 5 Z`}
          fill="#f6ecd2"
          stroke="#5a3a1c"
          strokeWidth="1"
        />
      )}
      {level === 0 && <path d="M6 5.5 H 18" stroke="#efe1bd" strokeWidth="2.5" />}
    </svg>
  )
}

export const PauseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
    <path d="M8 5 V 19 M16 5 V 19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
)

export const PlayIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
    <path d="M7 5 L 19 12 L 7 19 Z" fill="currentColor" />
  </svg>
)

type ShotPickerProps<Kind extends ShotKind> = {
  shot: Kind
  onPick: (shot: Kind) => void
  /** What there is to choose from. */
  kinds: readonly Kind[]
}

/** Which shot the gunners load: three small marks, the chosen one inked dark. */
export const ShotPicker = <Kind extends ShotKind>({
  shot,
  onPick,
  kinds,
}: ShotPickerProps<Kind>) => (
  <div
    className={`${PARCHMENT_CARD} flex items-center gap-0.5 rounded-full px-1 py-0.5`}
    role="radiogroup"
    aria-label="Чим заряджати"
  >
    {kinds.map((kind) => (
      <button
        key={kind}
        type="button"
        role="radio"
        aria-checked={shot === kind}
        aria-label={SHOT_NAMES[kind]}
        title={SHOT_NAMES[kind]}
        onClick={() => onPick(kind)}
        className={`flex h-9 w-9 items-center justify-center rounded-full ${
          shot === kind ? 'bg-[#5a3a1c] text-amber-100' : 'text-stone-800 active:bg-[#e8d6a8]'
        }`}
      >
        <ShotIcon kind={kind} />
      </button>
    ))}
  </div>
)

const ShotIcon = ({ kind, small }: { kind: ShotKind; small?: boolean }) => (
  <svg viewBox="0 0 24 24" className={small ? 'h-4 w-4' : 'h-6 w-6'} aria-hidden="true">
    {kind === 'round' && <circle cx="12" cy="12" r="5.5" fill="currentColor" />}
    {kind === 'chain' && (
      <g fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <circle cx="5.5" cy="12" r="3.5" stroke="none" />
        <circle cx="18.5" cy="12" r="3.5" stroke="none" />
        <path d="M8.5 12 q 3.5 -4 7 0" fill="none" />
      </g>
    )}
    {kind === 'grape' && (
      <g fill="currentColor">
        <circle cx="8" cy="8" r="2.3" />
        <circle cx="15.5" cy="7.5" r="2.3" />
        <circle cx="11.5" cy="13" r="2.3" />
        <circle cx="17.5" cy="15" r="2.3" />
        <circle cx="7" cy="16.5" r="2.3" />
        <circle cx="13" cy="19" r="2.3" />
      </g>
    )}
  </svg>
)

/** Both broadsides in one line: «◀ 5 с · ✓ ▶», port on the left as on the screen. */
const ReloadLine = ({ reload }: { reload: Record<Broadside, number | undefined> }) => {
  const mark = (side: Broadside) => {
    const seconds = reload[side]
    if (seconds === undefined) return <span className="text-stone-400">—</span>
    if (seconds === 0) return <span className={`font-semibold ${GAIN_TEXT}`}>✓</span>
    return <span>{Math.ceil(seconds)} с</span>
  }
  return (
    <span className="whitespace-nowrap" title="Перезарядка лівого і правого борту">
      {'◀\uFE0E'} {mark('port')} · {mark('starboard')} {'▶\uFE0E'}
    </span>
  )
}
