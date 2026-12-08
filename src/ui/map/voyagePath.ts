import type { PortId } from '../../data/ports.ts'
import type { Route } from '../../engine/travel.ts'
import { DOCK_OFFSET } from './dock.ts'
import { mapHeading, project, type MapPoint } from './projection.ts'
import { PORT_POSITIONS } from '../../data/map.ts'

export const dockPoint = (portId: PortId): MapPoint => {
  const port = project(PORT_POSITIONS[portId])
  const offset = DOCK_OFFSET[portId]
  return { x: port.x + offset.x, y: port.y + offset.y }
}

/**
 * The line drawn for a voyage, in map units: from the berth off the
 * departure port, through the open-sea waypoints, to the berth off the
 * destination. The ship sails exactly along it.
 */
export const voyagePath = (route: Route, from: PortId, to: PortId): MapPoint[] => [
  dockPoint(from),
  ...route.points.slice(1, -1).map(project),
  dockPoint(to),
]

const segmentLength = (a: MapPoint, b: MapPoint): number => Math.hypot(b.x - a.x, b.y - a.y)

/** Point at `progress` (0–1) of the path's drawn length, and the heading of that stretch. */
export const pointAlong = (
  path: readonly MapPoint[],
  progress: number,
): { at: MapPoint; heading: number } => {
  const first = path[0]
  if (first === undefined) throw new Error('Path has no points')
  const lengths = path.slice(1).map((point, i) => segmentLength(path[i] ?? first, point))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  let remaining = Math.min(1, Math.max(0, progress)) * total
  for (let i = 0; i < lengths.length; i++) {
    const a = path[i] ?? first
    const b = path[i + 1] ?? first
    const length = lengths[i] ?? 0
    if (remaining <= length || i === lengths.length - 1) {
      const t = length === 0 ? 1 : Math.min(1, remaining / length)
      return {
        at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        heading: mapHeading(a, b),
      }
    }
    remaining -= length
  }
  return { at: first, heading: 0 }
}

/** The docked ship's position and heading, bow towards the harbour. */
export const dockedShip = (portId: PortId): { at: MapPoint; heading: number } => {
  const at = dockPoint(portId)
  return { at, heading: mapHeading(at, project(PORT_POSITIONS[portId])) }
}
