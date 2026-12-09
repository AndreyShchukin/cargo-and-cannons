import type { GeoPoint } from '../data/map.ts'

const NAUTICAL_MILES_PER_DEGREE = 60

/**
 * Distance in nautical miles. A flat approximation (equirectangular) is
 * close enough for the short straight legs of a sea path.
 */
export const distanceBetween = (a: GeoPoint, b: GeoPoint): number => {
  const meanLat = ((a.lat + b.lat) / 2) * (Math.PI / 180)
  const north = (b.lat - a.lat) * NAUTICAL_MILES_PER_DEGREE
  const east = (b.lon - a.lon) * NAUTICAL_MILES_PER_DEGREE * Math.cos(meanLat)
  return Math.hypot(north, east)
}

/** Whole days at sea; even the shortest hop takes a day. */
export const travelDays = (distance: number, milesPerDay: number): number =>
  Math.max(1, Math.ceil(distance / milesPerDay))
