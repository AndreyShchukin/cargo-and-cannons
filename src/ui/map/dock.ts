import type { PortId } from '../../data/ports.ts'
import type { MapPoint } from './projection.ts'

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
