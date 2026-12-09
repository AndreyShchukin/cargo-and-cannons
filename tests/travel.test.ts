import { describe, expect, it } from 'vitest'
import { distanceBetween, travelDays } from '../src/engine/travel.ts'

describe('distanceBetween', () => {
  it('counts 60 nautical miles per degree of latitude', () => {
    expect(distanceBetween({ lat: 40, lon: 0 }, { lat: 41, lon: 0 })).toBeCloseTo(60)
  })

  it('shrinks degrees of longitude away from the equator', () => {
    const atEquator = distanceBetween({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })
    const north = distanceBetween({ lat: 60, lon: 0 }, { lat: 60, lon: 1 })
    expect(north).toBeCloseTo(atEquator / 2, 1)
  })
})

describe('travelDays', () => {
  it('rounds up and never drops below one day', () => {
    expect(travelDays(10, 170)).toBe(1)
    expect(travelDays(171, 170)).toBe(2)
  })
})
