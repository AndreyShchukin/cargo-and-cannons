import { describe, expect, it } from 'vitest'
import { SEA_LANES, SEA_NODE_POSITIONS, WAYPOINT_POSITIONS, type SeaNodeId, type WaypointId } from '../src/data/map.ts'
import { PORT_IDS } from '../src/data/ports.ts'

const neighbours = (node: SeaNodeId): SeaNodeId[] =>
  SEA_LANES.flatMap(([a, b]): SeaNodeId[] => (a === node ? [b] : b === node ? [a] : []))

describe('sea map', () => {
  it('places every node inside the map area (Atlantic to Levant, Madeira to Baltic)', () => {
    for (const { lat, lon } of Object.values(SEA_NODE_POSITIONS)) {
      expect(lat).toBeGreaterThan(28)
      expect(lat).toBeLessThan(60)
      expect(lon).toBeGreaterThan(-20)
      expect(lon).toBeLessThan(36)
    }
  })

  it('has no lane from a node to itself and no duplicate lanes', () => {
    const keys = SEA_LANES.map(([a, b]) => [a, b].sort().join('-'))
    expect(new Set(keys).size).toBe(keys.length)
    for (const [a, b] of SEA_LANES) expect(a).not.toBe(b)
  })

  it('connects every port to every other by sea', () => {
    const reached = new Set<SeaNodeId>(['lisbon'])
    const queue: SeaNodeId[] = ['lisbon']
    for (let node = queue.shift(); node; node = queue.shift()) {
      for (const next of neighbours(node)) {
        if (reached.has(next)) continue
        reached.add(next)
        queue.push(next)
      }
    }
    for (const portId of PORT_IDS) expect(reached).toContain(portId)
  })

  it('uses every waypoint in at least one lane', () => {
    const waypoints = Object.keys(WAYPOINT_POSITIONS) as WaypointId[]
    for (const node of waypoints) expect(neighbours(node).length).toBeGreaterThan(0)
  })
})
