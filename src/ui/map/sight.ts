import { SIGHT_RANGE } from '../../data/player.ts'
import { hasSkill, LOOKOUT_FACTOR, type Career } from '../../engine/career.ts'
import { unitsPerMileAt, type MapPoint } from './projection.ts'

/** How far the lookout sees from `at`, in map units: the clear circle around the ship. */
export const sightRadiusAt = (at: MapPoint): number => SIGHT_RANGE * unitsPerMileAt(at)

/** Whether a point on the map lies inside the lookout's circle. */
export const isInSight = (point: MapPoint, lookout: MapPoint, radius: number): boolean =>
  Math.hypot(point.x - lookout.x, point.y - lookout.y) <= radius

/**
 * The lookout's circle for this captain standing at `at`: a sharp lookout
 * sees half as far again. On the chart it grows towards the poles, as
 * every distance does on Mercator's sheet.
 */
export const sightRadiusFor = (career: Career, at: MapPoint): number =>
  sightRadiusAt(at) * (hasSkill(career, 'sharpLookout') ? LOOKOUT_FACTOR : 1)
