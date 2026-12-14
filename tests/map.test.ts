import { describe, expect, it } from 'vitest'
import { PORT_POSITIONS } from '../src/data/map.ts'

describe('sea map', () => {
  it('places every port inside the world map (58°S to 72°N)', () => {
    for (const { lat, lon } of Object.values(PORT_POSITIONS)) {
      expect(lat).toBeGreaterThan(-58)
      expect(lat).toBeLessThan(72)
      expect(lon).toBeGreaterThan(-180)
      expect(lon).toBeLessThan(180)
    }
  })
})
