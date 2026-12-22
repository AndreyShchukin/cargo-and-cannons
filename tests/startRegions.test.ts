import { describe, expect, it } from 'vitest'
import { START_REGION_IDS, START_REGIONS, startRegionOf } from '../src/data/startRegions.ts'
import { nearestPorts } from '../src/engine/passengers.ts'
import { START_PORTS, STARTING_PORT } from '../src/state/game.ts'

describe('starting regions', () => {
  it('hold every starting port exactly once and no other port', () => {
    const listed = START_REGION_IDS.flatMap((id) => [...START_REGIONS[id].ports])
    expect(listed.toSorted()).toEqual([...START_PORTS].toSorted())
  })

  it('know which waters a port lies in', () => {
    expect(startRegionOf(STARTING_PORT)).toBe('iberia')
    expect(startRegionOf('gdansk')).toBe('baltic')
    expect(startRegionOf('istanbul')).toBe('mediterranean')
  })
})

describe('nearest ports', () => {
  it('come nearest first, without the port itself or a closed one', () => {
    for (const portId of START_PORTS) {
      const near = nearestPorts(portId, 3)
      expect(near).toHaveLength(3)
      expect(near.map((each) => each.portId)).not.toContain(portId)
      expect(near.map((each) => each.portId)).not.toContain('arkhangelsk')
      expect(near.map((each) => each.miles)).toEqual(near.map((each) => each.miles).toSorted((a, b) => a - b))
    }
  })
})
