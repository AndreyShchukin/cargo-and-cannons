import { describe, expect, it } from 'vitest'
import type { GeoPoint } from '../src/data/map.ts'
import { STATE_SHAPES } from '../src/data/stateShapes.ts'
import { STATE_IDS, STATES } from '../src/data/states.ts'

/** Even–odd ray casting in degrees. */
const isInside = ({ lat, lon }: GeoPoint, ring: readonly GeoPoint[]): boolean => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!
    const b = ring[j]!
    if (
      a.lat > lat !== b.lat > lat &&
      lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon
    )
      inside = !inside
  }
  return inside
}

describe('states of the world around 1600', () => {
  it('each has its land cut and ready to draw', () => {
    expect(STATE_IDS.filter((stateId) => !STATE_SHAPES[stateId]?.fill)).toEqual([])
  })

  it('names each state inside its own outline', () => {
    const outside = STATE_IDS.filter(
      (stateId) =>
        !STATES[stateId].territories.some((ring) => isInside(STATES[stateId].labelAt, ring)),
    )
    expect(outside).toEqual([])
  })
})
