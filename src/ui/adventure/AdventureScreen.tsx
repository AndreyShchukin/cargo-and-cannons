import { useEffect, type PointerEvent, type ReactNode } from 'react'
import { isBackPress } from '../../platform/back.ts'
import { PauseIcon, PlayIcon } from '../battle/battleControls.tsx'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import type { Adventure } from './useAdventure.ts'
import type { Stick } from './useStick.ts'

type AdventureScreenProps<Run> = {
  label: string
  /** The colour of the water while the scene loads. */
  background: string
  adventure: Adventure<Run>
  stick: Stick
  title: string
  opening: string
  rules: readonly ReactNode[]
  keys: string
  startLabel: string
  /** Where the device cannot draw the scene: what happens instead, and the way on. */
  unseen: string
  onCannotShow: () => void
  /** The panels in the two upper corners. */
  left: ReactNode
  right: ReactNode
  news?: string | undefined
  /** The buttons under the right thumb. */
  children: ReactNode
}

/** A live 3D adventure, full screen: the scene, the stick, the panels, and the card with the rules. */
export const AdventureScreen = <Run,>({
  label,
  background,
  adventure,
  stick,
  title,
  opening,
  rules,
  keys,
  startLabel,
  unseen,
  onCannotShow,
  left,
  right,
  news,
  children,
}: AdventureScreenProps<Run>) => {
  const { glRef, overlayRef, ready, isPaused, isStarted, setPaused } = adventure

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || ready !== 'ready') return
      // The phone's Back button stops the adventure but never starts it.
      if (isBackPress(event) && isPaused) return
      setPaused(!isPaused)
      event.preventDefault()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [isPaused, ready, setPaused])

  return (
    <div
      className="fixed inset-0 z-30 touch-none overflow-hidden font-serif select-none"
      style={{ background }}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <canvas ref={glRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="absolute inset-0" {...stick.handlers} />
      {stick.shown && (
        <span
          className="pointer-events-none absolute h-26 w-26 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#f4e9cc]/60 bg-[#f4e9cc]/15"
          style={{ left: stick.shown.x, top: stick.shown.y }}
        >
          <span
            className="absolute top-1/2 left-1/2 h-12 w-12 rounded-full border border-amber-950/50 bg-[#f4e9cc]/80 shadow-lg"
            style={{
              transform: `translate(calc(-50% + ${stick.shown.dx}px), calc(-50% + ${stick.shown.dy}px))`,
            }}
          />
        </span>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 safe-p-2">
        {left}
        <button
          type="button"
          onClick={() => setPaused(!isPaused)}
          disabled={ready !== 'ready'}
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-900/50 bg-[#f4e9cc]/90 text-stone-800 shadow"
          aria-label={isPaused ? 'Продовжити' : 'Пауза'}
        >
          {isPaused ? <PlayIcon /> : <PauseIcon />}
        </button>
        {right}
      </div>

      {news && !isPaused && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.5rem,env(safe-area-inset-top))+6.5rem)] flex justify-center px-2 short:top-[calc(max(0.5rem,env(safe-area-inset-top))+3.75rem)]">
          <p
            className={`${PARCHMENT_CARD} max-w-sm rounded-full px-4 py-1.5 text-center text-sm font-semibold text-balance text-stone-900`}
            role="status"
          >
            {news}
          </p>
        </div>
      )}

      {!isPaused && (
        <div className="pointer-events-none absolute right-0 bottom-0 flex items-end justify-end gap-3 p-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      )}

      {isPaused && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/40 safe-p-3 sm:safe-p-4">
          <section
            className={`${PARCHMENT_CARD} flex max-h-full w-full max-w-md flex-col gap-3 px-4 py-4 text-center`}
          >
            <h2 className="text-xl font-bold text-stone-900">{isStarted ? 'Пауза' : title}</h2>
            {!isStarted && <p className="text-stone-700 italic short:hidden">{opening}</p>}
            <ul className="flex min-h-0 flex-col gap-1.5 overflow-y-auto text-left font-sans text-sm text-stone-700">
              {rules.map((rule, i) => (
                <li key={i}>{rule}</li>
              ))}
              <li className="hidden text-stone-500 sm:list-item short:hidden">{keys}</li>
            </ul>
            {ready === 'failed' && <p className="text-stone-700">{unseen}</p>}
            <button
              type="button"
              autoFocus
              disabled={ready === 'loading'}
              onClick={() => (ready === 'failed' ? onCannotShow() : setPaused(false))}
              className={`${SEAL_BUTTON} mx-auto min-h-11 min-w-44 shrink-0 whitespace-nowrap`}
            >
              {ready === 'loading'
                ? 'Хвилинку…'
                : ready === 'failed'
                  ? 'Далі'
                  : isStarted
                    ? 'Продовжити'
                    : startLabel}
            </button>
          </section>
        </div>
      )}
    </div>
  )
}

type DeedButtonProps = {
  label: string
  icon: ReactNode
  /** Lit up: now is the time for it. */
  isCalled?: boolean
  isDisabled?: boolean
  isHeld?: boolean
  onDown: () => void
  onUp?: () => void
}

/** A big round button with its name under it. */
export const DeedButton = ({
  label,
  icon,
  isCalled = false,
  isDisabled = false,
  isHeld = false,
  onDown,
  onUp,
}: DeedButtonProps) => (
  <button
    type="button"
    aria-label={label}
    disabled={isDisabled}
    onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      onDown()
    }}
    onPointerUp={onUp}
    onPointerCancel={onUp}
    onContextMenu={(event) => event.preventDefault()}
    className={`pointer-events-auto flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 shadow-lg shadow-black/30 transition-transform disabled:opacity-45 ${
      isCalled
        ? 'border-amber-100 bg-[#8a3a1e] text-amber-50'
        : 'border-amber-950/70 bg-[#f4e9cc]/90 text-stone-800'
    } ${isHeld ? 'scale-95' : ''}`}
  >
    {icon}
    <span className="font-sans text-xs font-semibold whitespace-nowrap">{label}</span>
  </button>
)

type GaugeProps = { name: string; share: number; isLow?: boolean; note?: string | undefined }

/** One line of a panel: a name and a bar. */
export const Gauge = ({ name, share, isLow = false, note }: GaugeProps) => (
  <div className="flex flex-col gap-0.5">
    <p className="flex justify-between gap-2 font-sans text-xs text-stone-700 tabular-nums">
      <span>{name}</span>
      {note && <span>{note}</span>}
    </p>
    <span
      className="h-2 overflow-hidden rounded-full bg-stone-300/80"
      role="meter"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
    >
      <span
        className={`block h-full rounded-full ${isLow ? 'bg-[#8a3a1e]' : 'bg-[#3f5a66]'}`}
        style={{ width: `${Math.max(0, Math.min(100, share * 100))}%` }}
      />
    </span>
  </div>
)

export const PANEL = `${PARCHMENT_CARD} flex w-[min(10.5rem,38vw)] flex-col gap-1 px-2 py-1.5`
