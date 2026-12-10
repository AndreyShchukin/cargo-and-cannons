import { useSyncExternalStore } from 'react'
import { music } from '../audio/music.ts'

const LOOK =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded text-stone-700 hover:bg-amber-900/10'

/** A small speaker that silences the music and the coins, and remembers it. The look can be replaced whole. */
export const SoundToggle = ({ className = LOOK }: { className?: string }) => {
  const muted = useSyncExternalStore(music.subscribe, music.isMuted, music.isMuted)
  const label = muted ? 'Увімкнути звук' : 'Вимкнути звук'
  return (
    <button
      type="button"
      onClick={music.toggleMuted}
      aria-label={label}
      aria-pressed={muted}
      title={label}
      className={className}
    >
      <svg
        viewBox="-10 -10 20 20"
        className="h-4.5 w-4.5"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M-8 -3 H-4 L1 -7.5 V7.5 L-4 3 H-8 Z" fill="currentColor" fillOpacity="0.25" />
        {muted ? (
          <path d="M4 -3.5 L9 3.5 M9 -3.5 L4 3.5" />
        ) : (
          <path d="M4 -3.5 Q6 0 4 3.5 M6.5 -6.5 Q10.5 0 6.5 6.5" />
        )}
      </svg>
    </button>
  )
}
