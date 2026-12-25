import { useRef, type PointerEvent, type ReactNode } from 'react'

/** A finger must travel this far sideways to turn a slide. */
const SWIPE_PX = 45

type StoryFrameProps = {
  titleId: string
  picture: ReactNode
  /** A button over the picture's corner. */
  corner?: ReactNode
  /** A sideways flick over the picture: 1 for the next slide, -1 for the one before. */
  onSwipe?: (step: 1 | -1) => void
  children: ReactNode
}

/** A page of the story: the picture above, or on a phone held sideways beside, the parchment with the words. */
export const StoryFrame = ({ titleId, picture, corner, onSwipe, children }: StoryFrameProps) => (
  <main
    aria-labelledby={titleId}
    className="themed-cursors fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#1c2a30] short:flex-row"
  >
    <div
      className="relative min-h-0 flex-1 touch-pan-y overflow-hidden select-none"
      {...useSwipe(onSwipe)}
    >
      {picture}
      <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 font-sans text-base sm:right-6 sm:top-6 short:right-3! short:top-3!">
        {corner}
      </div>
    </div>
    <section className="relative flex max-h-[62dvh] min-h-[19.5rem] shrink-0 flex-col overflow-y-auto border-t-4 border-[#5a3a20] bg-[#f0e3c0] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] font-serif text-lg leading-snug text-[#33241a] sm:min-h-60 sm:text-xl short:max-h-none! short:min-h-0! short:w-[46%] short:border-t-0 short:border-l-4 short:px-4! short:py-3! short:text-base!">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-3">{children}</div>
    </section>
  </main>
)

/** Reads a sideways flick of the finger over the picture: 1 for the next slide, -1 for the last one. */
const useSwipe = (onSwipe: ((step: 1 | -1) => void) | undefined) => {
  const from = useRef<number | undefined>(undefined)
  return {
    onPointerDown: (event: PointerEvent) => {
      from.current = event.clientX
    },
    onPointerUp: (event: PointerEvent) => {
      const start = from.current
      from.current = undefined
      if (start === undefined || Math.abs(event.clientX - start) < SWIPE_PX) return
      onSwipe?.(event.clientX < start ? 1 : -1)
    },
  }
}
