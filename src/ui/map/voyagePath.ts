import { PORT_POSITIONS, type GeoPoint } from '../../data/map.ts'
import type { PortId } from '../../data/ports.ts'
import { mapHeading, project, type MapPoint } from './projection.ts'

/**
 * Which way a ship in harbour faces, in degrees clockwise from north:
 * west (270) or east (90), with its stern towards the port's name so the
 * hull never covers it.
 */
const HARBOUR_HEADING = {
  lisbon: 270,
  antwerp: 270,
  genoa: 270,
  gdansk: 270,
  madeira: 270,
  alexandria: 90,
} as const satisfies Record<PortId, number>

/** Rounds of corner cutting; each one halves how sharp the turns are. */
const SMOOTHING_ROUNDS = 5

/**
 * How far from a turn the curve may start, in map units. Keeps the curve
 * close to the sea path, so it never swings over a nearby cape.
 */
const TURN_RADIUS = 6

export const portPoint = (portId: PortId): MapPoint => project(PORT_POSITIONS[portId])

/**
 * Chaikin corner cutting: replaces every corner with two points a quarter
 * of the way along its sides. The ends stay put, so the line still starts
 * and ends in the ports.
 */
const smooth = (points: readonly MapPoint[]): MapPoint[] => {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last || points.length < 3) return [...points]
  const cut = points.slice(1).flatMap((b, i) => {
    const a = points[i] ?? first
    return [
      { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
      { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 },
    ]
  })
  return [first, ...cut.slice(1, -1), last]
}

const toward = (from: MapPoint, to: MapPoint, distance: number): MapPoint => {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const t = length === 0 ? 0 : Math.min(0.5, distance / length)
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

/** Adds points just before and after every turn, so smoothing only rounds the corner itself. */
const boundTurns = (points: readonly MapPoint[]): MapPoint[] =>
  points.flatMap((point, i) => {
    const before = points[i - 1]
    const after = points[i + 1]
    if (!before || !after) return [point]
    return [toward(point, before, TURN_RADIUS), point, toward(point, after, TURN_RADIUS)]
  })

const withoutRepeats = (points: readonly MapPoint[]): MapPoint[] =>
  points.filter((p, i) => {
    const previous = points[i - 1]
    return !previous || Math.hypot(p.x - previous.x, p.y - previous.y) > 0.01
  })

/**
 * The line drawn for a voyage, in map units: a smooth curve through the
 * turns of a sea path. The ship sails exactly along it.
 */
export const voyagePath = (points: readonly GeoPoint[]): MapPoint[] => {
  let path = withoutRepeats(boundTurns(points.map(project)))
  for (let round = 0; round < SMOOTHING_ROUNDS; round++) path = smooth(path)
  return path
}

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

/** A ship in harbour lies on the port itself, level, stern towards the port's name. */
export const dockedShip = (portId: PortId): { at: MapPoint; heading: number } => {
  const port = portPoint(portId)
  const heading = HARBOUR_HEADING[portId]
  const nudge = heading === 270 ? -3 : 3
  return { at: { x: port.x + nudge, y: port.y }, heading }
}

/** The part of a drawn path still ahead of a ship at `progress` (0–1), starting at the ship. */
export const remainingPath = (path: readonly MapPoint[], progress: number): MapPoint[] => {
  const first = path[0]
  if (first === undefined) return []
  const lengths = path.slice(1).map((point, i) => segmentLength(path[i] ?? first, point))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  let covered = 0
  for (let i = 0; i < lengths.length; i++) {
    covered += lengths[i] ?? 0
    if (covered >= Math.min(1, Math.max(0, progress)) * total) {
      return [pointAlong(path, progress).at, ...path.slice(i + 1)]
    }
  }
  return [path.at(-1) ?? first]
}
