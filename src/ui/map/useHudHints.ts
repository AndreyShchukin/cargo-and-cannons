import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { hintText, type Hint } from './hudModel.ts'

/** How long a hint stays up on a phone after the finger lifts. */
const TOUCH_HINT_MS = 2500

/** Holding a finger this long on a figure shows its hint instead of pressing it. */
const LONG_PRESS_MS = 450

/** The widest a hint grows (max-w-72), to keep it inside the screen. */
const HINT_WIDTH = 288

/** Room kept between a hint and the screen's edge, and between a hint and its figure. */
const EDGE = 8
const GAP = 6

export type HintProps = {
  'aria-label': string
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
  onClickCapture: (event: MouseEvent<HTMLElement>) => void
  onContextMenu: (event: MouseEvent<HTMLElement>) => void
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: () => void
}

export type HintFor = (hint: Hint, options?: { tapShows?: boolean | undefined }) => HintProps

export type Shown = { hint: Hint; left: number; top: number }

/**
 * Hints that open under a figure: on hover with a mouse, on keyboard focus, and on a long
 * press with a finger. A plain tap still opens the figure's card; figures with no card
 * (`tapShows`) show their hint on a tap too, since a phone has nothing else to show it on.
 */
export const useHudHints = () => {
  const [shown, setShown] = useState<Shown>()
  const pressTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wasLongPress = useRef(false)
  const lastPointer = useRef('mouse')

  useEffect(
    () => () => {
      clearTimeout(pressTimer.current)
      clearTimeout(hideTimer.current)
    },
    [],
  )

  const show = (target: HTMLElement, hint: Hint) => {
    clearTimeout(hideTimer.current)
    const box = target.getBoundingClientRect()
    const room = window.innerWidth - HINT_WIDTH - EDGE
    setShown({ hint, left: Math.max(EDGE, Math.min(box.left, room)), top: box.bottom + GAP })
  }
  const hide = () => {
    clearTimeout(hideTimer.current)
    setShown(undefined)
  }
  const hideSoon = () => {
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setShown(undefined), TOUCH_HINT_MS)
  }

  const hintFor: HintFor = (hint, { tapShows = false } = {}) => ({
    'aria-label': hintText(hint),
    onPointerEnter: (event) => {
      lastPointer.current = event.pointerType
      if (event.pointerType === 'mouse') show(event.currentTarget, hint)
    },
    onPointerLeave: (event) => {
      if (event.pointerType === 'mouse') hide()
    },
    onPointerDown: (event) => {
      lastPointer.current = event.pointerType
      if (event.pointerType === 'mouse') return
      wasLongPress.current = false
      const target = event.currentTarget
      clearTimeout(pressTimer.current)
      pressTimer.current = setTimeout(() => {
        wasLongPress.current = true
        show(target, hint)
      }, LONG_PRESS_MS)
    },
    onPointerUp: () => {
      clearTimeout(pressTimer.current)
      if (lastPointer.current !== 'mouse') hideSoon()
    },
    onPointerCancel: () => {
      clearTimeout(pressTimer.current)
      hideSoon()
    },
    onClickCapture: (event) => {
      if (lastPointer.current === 'mouse') return
      if (wasLongPress.current) {
        // The finger was held for the hint: this lift is not a press of the figure.
        wasLongPress.current = false
        event.preventDefault()
        event.stopPropagation()
      } else if (tapShows) {
        show(event.currentTarget, hint)
        hideSoon()
      }
    },
    onContextMenu: (event) => {
      if (lastPointer.current !== 'mouse') event.preventDefault()
    },
    onFocus: (event) => {
      if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget, hint)
    },
    onBlur: hide,
  })

  return { shown, hintFor }
}
