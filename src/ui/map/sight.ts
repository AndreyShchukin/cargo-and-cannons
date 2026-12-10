import { SIGHT_RANGE } from '../../data/player.ts'
import { hasSkill, LOOKOUT_FACTOR, type Career } from '../../engine/career.ts'
import { project, type MapPoint } from './projection.ts'

/** Map units per nautical mile, north to south (20 per degree, 60 miles per degree). */
const UNITS_PER_MILE = project({ lat: 0, lon: 0 }).y / 60 - project({ lat: 1, lon: 0 }).y / 60

/** How far the lookout sees, in map units: the clear circle around the ship. */
export const SIGHT_RADIUS = SIGHT_RANGE * UNITS_PER_MILE

/** Whether a point on the map lies inside the lookout's circle. */
export const isInSight = (point: MapPoint, lookout: MapPoint, radius = SIGHT_RADIUS): boolean =>
  Math.hypot(point.x - lookout.x, point.y - lookout.y) <= radius

/** The lookout's circle for this captain: a sharp lookout sees half as far again. */
export const sightRadiusFor = (career: Career): number =>
  hasSkill(career, 'sharpLookout') ? SIGHT_RADIUS * LOOKOUT_FACTOR : SIGHT_RADIUS
