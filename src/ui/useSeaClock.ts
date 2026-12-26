import { useEffect, useRef, useState } from 'react'
import { IS_APP, isAway, onAwayChange } from '../platform/app.ts'

type Progress = { key: unknown; fraction: number }

/** Time banked into the current day, in real milliseconds; may run days ahead after a hidden spell. */
export type ClockTime = { ms: number }

/** How often a hidden tab checks the clock; browsers stop drawing frames there. */
export const HIDDEN_TICK_MS = 1000

/** The longest gap between two ticks the phone app counts: a longer one means the phone froze it. */
const APP_GAP_MS = 1000

/**
 * Real time since the last tick that counts towards the day. A hidden tab's
 * time counts in full, a put-away app's not at all.
 */
export const countedStep = (now: number, last: number | undefined, isApp: boolean): number => {
  if (last === undefined) return 0
  const gap = now - last
  return isApp && gap > APP_GAP_MS ? 0 : gap
}

/**
 * Banks `step` real milliseconds and tells whether a day ended. At most one
 * day ends per call, so the game can stop between days (an event card, a
 * pirate, arrival) instead of rushing past them; the rest stays banked and
 * is caught up a day per frame.
 */
export const advanceClock = (
  time: ClockTime,
  step: number,
  msPerDay: number,
  dayEndsAt = 1,
): boolean => {
  time.ms += Math.max(0, step)
  const end = Math.min(1, Math.max(0, dayEndsAt)) * msPerDay
  if (time.ms < end) return false
  // A day cut short by arrival starts the next one afresh; a full day carries its overshoot.
  time.ms = end < msPerDay ? 0 : time.ms - msPerDay
  return true
}

/** Drops whole days still banked when the clock stops: what follows a pause starts fresh. */
export const settleClock = (time: ClockTime, msPerDay: number) => {
  if (time.ms >= msPerDay) time.ms %= msPerDay
}

const isHidden = () => typeof document !== 'undefined' && document.hidden

/**
 * Real time ticking game days while the ship is under way. Calls `onDay`
 * every `msPerDay` and returns how far into the current day it is (0–1), so
 * the ship can glide between one day's position and the next. Keeps going
 * while the tab is hidden: a timer stands in for the frames the browser
 * stops drawing, and days the browser held back are caught up on return.
 * In the phone app the sea waits instead while the app is put away.
 */
export const useSeaClock = (
  isRunning: boolean,
  msPerDay: number,
  onDay: () => void,
  /** Starts the day afresh when it changes, as on setting a new course. */
  resetKey: unknown,
  /**
   * Share of the day (0–1) at which this day ends early: the moment the ship
   * reaches her destination, so she docks then instead of waiting out the day.
   */
  dayEndsAt = 1,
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
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      if (IS_APP && (isHidden() || isAway())) last = undefined
      else if (isHidden()) timer = setTimeout(tick, HIDDEN_TICK_MS)
      else frame = requestAnimationFrame(tick)
    }
    const tick = () => {
      frame = 0
      timer = undefined
      const now = performance.now()
      if (elapsedRef.current.key !== resetKey) elapsedRef.current = { key: resetKey, ms: 0 }
      const current = elapsedRef.current
      const step = countedStep(now, last, IS_APP)
      last = now
      if (advanceClock(current, step, msPerDay, dayEndsAt)) onDayRef.current()
      setProgress({ key: resetKey, fraction: Math.min(1, current.ms / msPerDay) })
      schedule()
    }
    // Hiding or showing the tab switches between frames and the timer at once.
    const onVisibility = () => {
      cancelAnimationFrame(frame)
      if (timer !== undefined) clearTimeout(timer)
      schedule()
    }
    document.addEventListener('visibilitychange', onVisibility)
    const stopWatching = onAwayChange(onVisibility)
    schedule()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      stopWatching()
      cancelAnimationFrame(frame)
      if (timer !== undefined) clearTimeout(timer)
      settleClock(elapsedRef.current, msPerDay)
    }
  }, [isRunning, msPerDay, resetKey, dayEndsAt])

  return progress.key === resetKey ? progress.fraction : 0
}
