import type { GeoPoint } from '../../data/map.ts'

/** Map area: from the Azores to the Caspian, from the Sahara and the Red Sea to the middle of Scandinavia. */
export const MAP_BOUNDS = { west: -32, east: 48, south: 24, north: 66 } as const

/** SVG units per degree of latitude. */
const SCALE = 20

/**
 * Longitude degrees are shortened by cos(45°), the middle of the map, so
 * shapes look right without a real conic projection.
 */
const LON_SCALE = SCALE * Math.cos((45 * Math.PI) / 180)

export const MAP_WIDTH = Math.round((MAP_BOUNDS.east - MAP_BOUNDS.west) * LON_SCALE)
export const MAP_HEIGHT = Math.round((MAP_BOUNDS.north - MAP_BOUNDS.south) * SCALE)

export type MapPoint = { x: number; y: number }

export const project = ({ lat, lon }: GeoPoint): MapPoint => ({
  x: (lon - MAP_BOUNDS.west) * LON_SCALE,
  y: (MAP_BOUNDS.north - lat) * SCALE,
})

/** Heading on the drawn map in degrees clockwise from up. */
export const mapHeading = (from: MapPoint, to: MapPoint): number =>
  ((Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI + 360) % 360

/** The inverse of `project`: a point on the drawn map back to degrees. */
export const unproject = ({ x, y }: MapPoint): GeoPoint => ({
  lat: MAP_BOUNDS.north - y / SCALE,
  lon: MAP_BOUNDS.west + x / LON_SCALE,
})
