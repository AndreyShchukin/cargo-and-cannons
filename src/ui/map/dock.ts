import { PORT_POSITIONS } from '../../data/map.ts'
import type { PortId } from '../../data/ports.ts'
import { mapHeading, project, type MapPoint } from './projection.ts'

/**
 * Where a docked ship lies off each port, in map units: on open water,
 * clear of the port marker and its name.
 */
export const DOCK_OFFSET = {
  lisbon: { x: -15, y: 2 },
  antwerp: { x: -14, y: -8 },
  genoa: { x: -2, y: 15 },
  gdansk: { x: 0, y: -14 },
  madeira: { x: -15, y: 0 },
  alexandria: { x: 2, y: -15 },
} as const satisfies Record<PortId, MapPoint>

/** The docked ship's position and heading, bow towards the harbour. */
export const dockedShip = (portId: PortId): { at: MapPoint; heading: number } => {
  const port = project(PORT_POSITIONS[portId])
  const offset = DOCK_OFFSET[portId]
  const at = { x: port.x + offset.x, y: port.y + offset.y }
  return { at, heading: mapHeading(at, port) }
}
