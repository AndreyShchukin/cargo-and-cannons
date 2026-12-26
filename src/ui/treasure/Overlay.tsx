import { useEffect, type ReactNode } from 'react'
import { PARCHMENT_CARD } from '../theme.ts'

type OverlayProps = {
  titleId: string
  /** Closes on Escape; left out where the player has to choose. */
  onClose?: () => void
  className?: string
  children: ReactNode
}

/** A parchment card in the middle of a darkened screen; the world waits behind it. */
export const Overlay = ({ titleId, onClose, className = 'max-w-lg', children }: OverlayProps) => {
  useEffect(() => {
    // Caught first and kept from a window underneath, which has keys of its own.
    const onKey = (event: KeyboardEvent) => {
      event.stopImmediatePropagation()
      if (event.key !== 'Escape' || !onClose) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-900/45 safe-p-2 sm:safe-p-4">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`${PARCHMENT_CARD} sea-event-in relative flex max-h-full w-full flex-col overflow-y-auto px-4 py-4 font-serif sm:px-5 ${className}`}
      >
        {children}
      </article>
    </div>
  )
}

export const CloseButton = ({ onClose }: { onClose: () => void }) => (
  <button
    type="button"
    onClick={onClose}
    className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center text-2xl leading-none text-stone-500 hover:text-stone-900"
    aria-label="Закрити"
  >
    ×
  </button>
)
