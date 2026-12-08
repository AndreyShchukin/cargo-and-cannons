import { SEA_LANES, SEA_NODE_POSITIONS, type GeoPoint, type SeaNodeId } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'

const NAUTICAL_MILES_PER_DEGREE = 60

export type Route = {
  /** Nodes from departure to destination, both included. */
  nodes: readonly SeaNodeId[]
  /** Positions of those nodes, the polyline a ship sails along. */
  points: readonly GeoPoint[]
  /** Total length in nautical miles. */
  distance: number
}

/**
 * Distance in nautical miles. A flat approximation (equirectangular) is
 * close enough for straight sea lanes of a few hundred miles.
 */
export const distanceBetween = (a: GeoPoint, b: GeoPoint): number => {
  const meanLat = ((a.lat + b.lat) / 2) * (Math.PI / 180)
  const north = (b.lat - a.lat) * NAUTICAL_MILES_PER_DEGREE
  const east = (b.lon - a.lon) * NAUTICAL_MILES_PER_DEGREE * Math.cos(meanLat)
  return Math.hypot(north, east)
}

const isPort = (node: SeaNodeId): node is PortId => PORT_IDS.some((portId) => portId === node)

const neighboursOf = (node: SeaNodeId): SeaNodeId[] =>
  SEA_LANES.flatMap(([a, b]): SeaNodeId[] => {
    if (a === node) return [b]
    if (b === node) return [a]
    return []
  })

const laneLength = (a: SeaNodeId, b: SeaNodeId): number =>
  distanceBetween(SEA_NODE_POSITIONS[a], SEA_NODE_POSITIONS[b])

const pathBack = (previous: Map<SeaNodeId, SeaNodeId>, to: SeaNodeId): SeaNodeId[] => {
  const nodes: SeaNodeId[] = [to]
  for (let node = previous.get(to); node; node = previous.get(node)) nodes.unshift(node)
  return nodes
}

/**
 * Shortest route by sea (Dijkstra over the lanes). Routes never pass through
 * a third port, so a voyage is always one leg from harbour to harbour.
 */
export const findRoute = (from: PortId, to: PortId): Route => {
  const distance = new Map<SeaNodeId, number>([[from, 0]])
  const previous = new Map<SeaNodeId, SeaNodeId>()
  const done = new Set<SeaNodeId>()

  const closestOpen = (): SeaNodeId | undefined => {
    let best: SeaNodeId | undefined
    for (const [node, d] of distance) {
      if (done.has(node)) continue
      if (best === undefined || d < (distance.get(best) ?? Infinity)) best = node
    }
    return best
  }

  for (let node = closestOpen(); node && node !== to; node = closestOpen()) {
    done.add(node)
    if (node !== from && isPort(node)) continue
    const here = distance.get(node) ?? 0
    for (const next of neighboursOf(node)) {
      const through = here + laneLength(node, next)
      if (through >= (distance.get(next) ?? Infinity)) continue
      distance.set(next, through)
      previous.set(next, node)
    }
  }

  const total = distance.get(to)
  if (total === undefined) throw new Error(`No sea route from ${from} to ${to}`)
  const nodes = from === to ? [from] : pathBack(previous, to)
  return { nodes, points: nodes.map((node) => SEA_NODE_POSITIONS[node]), distance: total }
}

/** Whole days at sea; even the shortest hop takes a day. */
export const travelDays = (distance: number, milesPerDay: number): number =>
  Math.max(1, Math.ceil(distance / milesPerDay))

/**
 * Where a ship is after covering `progress` (0–1) of the route, and its
 * heading in degrees clockwise from north, and the lane it is on.
 * Drives the sailing animation.
 */
export const positionAlong = (
  route: Route,
  progress: number,
): { point: GeoPoint; heading: number; leg: readonly [GeoPoint, GeoPoint] } => {
  const { points } = route
  const first = points[0]
  if (first === undefined) throw new Error('Route has no points')
  const target = Math.min(1, Math.max(0, progress)) * route.distance
  let travelled = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] ?? first
    const b = points[i] ?? first
    const leg = distanceBetween(a, b)
    if (travelled + leg >= target || i === points.length - 1) {
      const t = leg === 0 ? 1 : Math.min(1, (target - travelled) / leg)
      return {
        point: { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t },
        heading: headingBetween(a, b),
        leg: [a, b],
      }
    }
    travelled += leg
  }
  return { point: first, heading: 0, leg: [first, first] }
}

const headingBetween = (a: GeoPoint, b: GeoPoint): number => {
  const meanLat = ((a.lat + b.lat) / 2) * (Math.PI / 180)
  const north = b.lat - a.lat
  const east = (b.lon - a.lon) * Math.cos(meanLat)
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360
}
