import { describe, expect, it } from 'vitest'
import { PORT_POSITIONS } from '../src/data/map.ts'

describe('sea map', () => {
  it('places every port inside the map area (Atlantic to Levant, Madeira to Bergen)', () => {
    for (const { lat, lon } of Object.values(PORT_POSITIONS)) {
      expect(lat).toBeGreaterThan(28)
      expect(lat).toBeLessThan(62)
      expect(lon).toBeGreaterThan(-20)
      expect(lon).toBeLessThan(36)
    }
  })
})
