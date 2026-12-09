import { describe, expect, it } from 'vitest'
import { clockText, darknessAt, glowAt, hourOf, phaseOf } from '../src/ui/dayTime.ts'

describe('the game clock', () => {
  it('starts each day at dawn and runs round the 24 hours', () => {
    expect(hourOf(0)).toBe(6)
    expect(hourOf(0.25)).toBe(12)
    expect(hourOf(0.75)).toBe(0)
  })

  it('reads in 24-hour time to ten minutes', () => {
    expect(clockText(6)).toBe('06:00')
    expect(clockText(13.75)).toBe('13:40')
    expect(clockText(23.99)).toBe('23:50')
  })

  it('is light by day, dark by night, and glows at sunrise and sunset', () => {
    expect(darknessAt(13)).toBe(0)
    expect(darknessAt(1)).toBe(1)
    expect(darknessAt(6)).toBeCloseTo(0.5)
    expect(darknessAt(20)).toBeCloseTo(0.5)
    expect(glowAt(6)).toBe(1)
    expect(glowAt(13)).toBe(0)
    expect(phaseOf(6.5)).toBe('dawn')
    expect(phaseOf(12)).toBe('day')
    expect(phaseOf(20)).toBe('dusk')
    expect(phaseOf(2)).toBe('night')
  })
})
