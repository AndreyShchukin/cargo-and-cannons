import { useEffect, useRef, useState } from 'react'

/** How long the wax seal must be held down before the contract is sealed. */
export const SEAL_HOLD_MS = 1200

type SealButtonProps = {
  /** The bank's short mark pressed into the wax. */
  mark: string
  isDisabled: boolean
  /** What is being sealed, for those who hear the screen. */
  label?: string
  /** Progress 0–1 while held, so the quill can write the name along. */
  onProgress: (share: number) => void
  onSealed: () => void
}

/**
 * The bank's red wax seal: pressed and held (mouse, finger, or Enter/Space)
 * until the ring closes; let go early and nothing is signed.
 */
export const SealButton = ({
  mark,
  isDisabled,
  label = 'Скріпити договір печаткою: натисни й тримай',
  onProgress,
  onSealed,
}: SealButtonProps) => {
  const [share, setShare] = useState(0)
  const started = useRef<number | undefined>(undefined)
  const frame = useRef<number | undefined>(undefined)

  const stop = (isDone = false) => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    frame.current = undefined
    started.current = undefined
    if (!isDone) {
      setShare(0)
      onProgress(0)
    }
  }

  const tick = (now: number) => {
    if (started.current === undefined) return
    const next = Math.min(1, (now - started.current) / SEAL_HOLD_MS)
    setShare(next)
    onProgress(next)
    if (next >= 1) {
      stop(true)
      onSealed()
      return
    }
    frame.current = requestAnimationFrame(tick)
  }

  const start = () => {
    if (isDisabled || started.current !== undefined) return
    started.current = performance.now()
    frame.current = requestAnimationFrame(tick)
  }

  // Leaving the desk mid-press drops the hold without signing anything.
  useEffect(
    () => () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    },
    [],
  )

  const ring = 2 * Math.PI * 44
  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-label={label}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        start()
      }}
      onPointerUp={() => stop()}
      onPointerCancel={() => stop()}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
          event.preventDefault()
          start()
        }
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' || event.key === ' ') stop()
      }}
      onContextMenu={(event) => event.preventDefault()}
      className="relative grid size-24 shrink-0 touch-none place-items-center rounded-full outline-offset-4 select-none disabled:opacity-40 short:size-18"
    >
      <svg viewBox="0 0 96 96" className="absolute inset-0" aria-hidden="true">
        <circle cx="48" cy="48" r="44" fill="none" stroke="#d8c49a" strokeWidth="5" />
        <circle
          cx="48"
          cy="48"
          r="44"
          fill="none"
          stroke="#8a1e14"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={ring}
          strokeDashoffset={ring * (1 - share)}
          transform="rotate(-90 48 48)"
        />
      </svg>
      <span
        className="grid size-[74%] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d24a3a,#8a1e14_70%)] text-center font-serif text-[13px] leading-tight text-[#f2c0a8] shadow-[0_2px_4px_rgba(0,0,0,.4)] transition-transform short:text-[10px]"
        style={{ transform: `scale(${1 - share * 0.08})` }}
      >
        {mark}
      </span>
    </button>
  )
}
