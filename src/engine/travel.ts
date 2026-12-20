import type { GeoPoint } from '../data/map.ts'

const NAUTICAL_MILES_PER_DEGREE = 60

/** A difference of longitude taken the short way round, from -180 up to 180 degrees. */
export const wrapLongitude = (degrees: number): number => {
  const wrapped = (((degrees + 180) % 360) + 360) % 360 - 180
  return wrapped === -180 && degrees > 0 ? 180 : wrapped
}

/** A longitude back on the chart, from -180 up to 180: the Pacific joins across its edge. */
export const onChart = (point: GeoPoint): GeoPoint =>
  point.lon >= -180 && point.lon < 180 ? point : { ...point, lon: wrapLongitude(point.lon) }

/**
 * Distance in nautical miles. A flat approximation (equirectangular) is
 * close enough for the short straight legs of a sea path.
 */
export const distanceBetween = (a: GeoPoint, b: GeoPoint): number => {
  const meanLat = ((a.lat + b.lat) / 2) * (Math.PI / 180)
  const north = (b.lat - a.lat) * NAUTICAL_MILES_PER_DEGREE
  const east = wrapLongitude(b.lon - a.lon) * NAUTICAL_MILES_PER_DEGREE * Math.cos(meanLat)
  return Math.hypot(north, east)
}

/** Whole days at sea; even the shortest hop takes a day. */
export const travelDays = (distance: number, milesPerDay: number): number =>
  Math.max(1, Math.ceil(distance / milesPerDay))
