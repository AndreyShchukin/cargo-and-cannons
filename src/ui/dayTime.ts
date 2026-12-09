/**
 * Hours of the game day. A day starts at dawn, as sailors count it, so the
 * clock reads 06:00 the moment a new day begins.
 */
export const DAY_STARTS_AT = 6

export const SUNRISE = 6
export const SUNSET = 20

/** Hours the light takes to come and go around sunrise and sunset. */
const TWILIGHT = 1.5

/** Hour of the day, 0–24, at `fraction` (0–1) of a game day. */
export const hourOf = (fraction: number): number => (DAY_STARTS_AT + fraction * 24) % 24

/** «06:40»: the time on a 24-hour clock, to the nearest ten minutes. */
export const clockText = (hour: number): string => {
  const tenMinutes = Math.floor((hour * 60) / 10) % 144
  const hours = Math.floor(tenMinutes / 6)
  const minutes = (tenMinutes % 6) * 10
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export type DayPhase = 'night' | 'dawn' | 'day' | 'dusk'

export const phaseOf = (hour: number): DayPhase => {
  if (Math.abs(hour - SUNRISE) < TWILIGHT) return 'dawn'
  if (Math.abs(hour - SUNSET) < TWILIGHT) return 'dusk'
  return hour > SUNRISE && hour < SUNSET ? 'day' : 'night'
}
