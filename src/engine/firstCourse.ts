import { ISLAND_POSITION } from '../data/island.ts'
import { STARTING_SHIP_SPEED } from '../data/player.ts'
import { PORT_POSITIONS } from '../data/map.ts'
import type { PortId } from '../data/ports.ts'
import { findSeaPath } from './navigation.ts'
import { travelDays } from './travel.ts'

const known = new Map<PortId, number>()

/** Days the starting ship takes from the island to a port; each way is looked for once. */
export const daysFromIsland = (portId: PortId): number => {
  const ready = known.get(portId)
  if (ready !== undefined) return ready
  const path = findSeaPath(ISLAND_POSITION, PORT_POSITIONS[portId])
  const days = path ? travelDays(path.distance, STARTING_SHIP_SPEED) : 0
  known.set(portId, days)
  return days
}
