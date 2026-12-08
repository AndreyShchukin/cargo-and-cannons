import { useEffect, useRef, useState } from 'react'

/** Real time per day at sea, so a long voyage feels longer than a short one. */
const MS_PER_DAY = 400
const MIN_DURATION_MS = 1500
const MAX_DURATION_MS = 6000

export const voyageDuration = (days: number): number =>
  Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, days * MS_PER_DAY))

/** Slow start and slow arrival, like a ship leaving and entering harbour. */
const easeInOut = (t: number): number => (1 - Math.cos(Math.PI * t)) / 2

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Runs a voyage animation for `days` and calls `onArrive` once at the end.
 * Returns eased progress (0–1), elapsed time for small effects like rocking,
 * and `skip` to arrive at once.
 */
export const useVoyageAnimation = (days: number, onArrive: () => void) => {
  const [frame, setFrame] = useState({ progress: 0, elapsed: 0 })
  const arriveRef = useRef(onArrive)
  const skippedRef = useRef(false)
  const arrivedRef = useRef(false)

  useEffect(() => {
    arriveRef.current = onArrive
  })

  useEffect(() => {
    const arrive = () => {
      if (arrivedRef.current) return
      arrivedRef.current = true
      arriveRef.current()
    }
    if (prefersReducedMotion()) {
      arrive()
      return
    }
    const duration = voyageDuration(days)
    let start: number | undefined
    let handle = 0
    const tick = (now: number) => {
      start ??= now
      const elapsed = now - start
      const linear = skippedRef.current ? 1 : Math.min(1, elapsed / duration)
      setFrame({ progress: easeInOut(linear), elapsed })
      if (linear < 1) handle = requestAnimationFrame(tick)
      else arrive()
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [days])

  const skip = () => {
    skippedRef.current = true
  }

  return { ...frame, skip }
}
