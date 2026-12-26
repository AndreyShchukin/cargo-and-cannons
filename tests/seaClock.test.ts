import { describe, expect, it } from 'vitest'
import { advanceClock, countedStep, settleClock, type ClockTime } from '../src/ui/useSeaClock.ts'

const DAY = 8000

/** Feeds the clock real-time steps (ms) and counts the days that end. */
const run = (time: ClockTime, ticks: number[], dayEndsAt = 1) =>
  ticks.filter((step) => advanceClock(time, step, DAY, dayEndsAt)).length

describe('sea clock', () => {
  it('ends a day every 8 seconds of real time', () => {
    const time = { ms: 0 }
    expect(run(time, Array<number>(80).fill(1000))).toBe(10)
    expect(time.ms).toBe(0)
  })

  it('keeps counting while the tab is hidden and the browser slows the timer', () => {
    // A minute between checks, as Chrome does after five hidden minutes.
    const time = { ms: 0 }
    expect(run(time, [60_000])).toBe(1)
    expect(time.ms).toBe(52_000)
    // Back in view, banked days come one per frame until caught up.
    expect(run(time, Array<number>(10).fill(16))).toBe(6)
    expect(time.ms).toBeLessThan(DAY)
  })

  it('ends at most one day per tick, so a card can stop the clock between days', () => {
    const time = { ms: 0 }
    expect(advanceClock(time, 5 * DAY, DAY)).toBe(true)
    expect(time.ms).toBe(4 * DAY)
  })

  it('forgets banked days when the clock stops for an event', () => {
    const time = { ms: 3 * DAY + 500 }
    settleClock(time, DAY)
    expect(time.ms).toBe(500)
  })

  it('docks at the moment of arrival instead of waiting out the day', () => {
    const time = { ms: 0 }
    expect(advanceClock(time, 0.4 * DAY, DAY, 0.5)).toBe(false)
    expect(advanceClock(time, 0.2 * DAY, DAY, 0.5)).toBe(true)
    expect(time.ms).toBe(0)
  })

  it('counts all the time of a hidden tab, but none of a put-away app', () => {
    expect(countedStep(120_000, 0, false)).toBe(120_000)
    expect(countedStep(120_000, 0, true)).toBe(0)
    expect(countedStep(16, 0, true)).toBe(16)
    expect(countedStep(500, undefined, true)).toBe(0)
  })
})
