import { useEffect, useRef, useState } from 'react'

type Progress = { key: unknown; fraction: number }

/**
 * Real time ticking game days while the ship is under way. Calls `onDay`
 * every `msPerDay` and returns how far into the current day it is (0–1), so
 * the ship can glide between one day's position and the next.
 */
export const useSeaClock = (
  isRunning: boolean,
  msPerDay: number,
  onDay: () => void,
  /** Starts the day afresh when it changes, as on setting a new course. */
  resetKey: unknown,
): number => {
  const [progress, setProgress] = useState<Progress>({ key: resetKey, fraction: 0 })
  const onDayRef = useRef(onDay)
  const elapsedRef = useRef({ key: resetKey, ms: 0 })

  useEffect(() => {
    onDayRef.current = onDay
  })

  useEffect(() => {
    if (!isRunning) return
    let last: number | undefined
    let handle = 0
    const tick = (now: number) => {
      const elapsed = elapsedRef.current
      if (elapsed.key !== resetKey) elapsedRef.current = { key: resetKey, ms: 0 }
      // A background tab pauses frames; never jump more than a day on return.
      const step = last === undefined ? 0 : Math.min(now - last, msPerDay)
      last = now
      const current = elapsedRef.current
      current.ms += step
      if (current.ms >= msPerDay) {
        current.ms -= msPerDay
        onDayRef.current()
      }
      setProgress({ key: resetKey, fraction: current.ms / msPerDay })
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [isRunning, msPerDay, resetKey])

  return progress.key === resetKey ? progress.fraction : 0
}
