import type { GeoPoint } from '../data/map.ts'
import type { SeaPath } from './navigation.ts'
import { distanceBetween, onChart, wrapLongitude } from './travel.ts'

/**
 * A ship under way: the path it follows and how far along it has sailed.
 * Plain data, so the player's ship and, later, every other ship on the map
 * move with the same functions and fit in a save.
 */
export type Course = {
  path: SeaPath
  /**
   * Nautical miles sailed from the start of the path. Below zero for a
   * course set partway through a day: the miles already sailed that day
   * on the way to its start.
   */
  sailed: number
}

export type ShipFix = {
  at: GeoPoint
  /** Degrees clockwise from north. */
  heading: number
}

/** A course from the start of `path`, set after sailing `milesToday` since dawn. */
export const startCourse = (path: SeaPath, milesToday = 0): Course => ({
  path,
  sailed: 0 - milesToday,
})

export const milesLeft = (course: Course): number =>
  Math.max(0, course.path.distance - course.sailed)

export const isCourseDone = (course: Course): boolean => milesLeft(course) <= 1e-9

/** Bearing from one point to another in degrees clockwise from north. */
export const bearing = (from: GeoPoint, to: GeoPoint): number => {
  const meanLat = ((from.lat + to.lat) / 2) * (Math.PI / 180)
  const north = to.lat - from.lat
  const east = wrapLongitude(to.lon - from.lon) * Math.cos(meanLat)
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360
}

/**
 * Where on the path a ship is after `miles`, and which way it is heading.
 * The point may lie past the chart's Pacific edge, as the path's turns do.
 */
const fixOnPath = (path: SeaPath, miles: number): ShipFix => {
  const first = path.points[0]
  if (!first) throw new Error('Sea path has no points')
  let remaining = Math.max(0, miles)
  let heading = 0
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1] ?? first
    const b = path.points[i] ?? first
    const length = distanceBetween(a, b)
    if (length === 0) continue
    heading = bearing(a, b)
    if (remaining <= length) {
      const t = remaining / length
      return { at: { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t }, heading }
    }
    remaining -= length
  }
  return { at: path.points.at(-1) ?? first, heading }
}

/** Where on the path a ship is after `miles`, back on the chart, and which way it is heading. */
export const fixAlong = (path: SeaPath, miles: number): ShipFix => {
  const fix = fixOnPath(path, miles)
  return { ...fix, at: onChart(fix.at) }
}

export const courseFix = (course: Course): ShipFix => fixAlong(course.path, course.sailed)

/** Sails `miles` further along the course, stopping at its end. */
export const sailCourse = (course: Course, miles: number): Course => ({
  ...course,
  sailed: Math.min(course.path.distance, course.sailed + Math.max(0, miles)),
})

/** The stretch of a path between two distances along it, turns included. */
export const stretchOf = (path: SeaPath, fromMiles: number, toMiles: number): GeoPoint[] => {
  const points: GeoPoint[] = [fixOnPath(path, fromMiles).at]
  let covered = 0
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1]
    const b = path.points[i]
    if (!a || !b) continue
    covered += distanceBetween(a, b)
    if (covered > fromMiles && covered < toMiles) points.push(b)
  }
  points.push(fixOnPath(path, toMiles).at)
  return points.map(onChart)
}
