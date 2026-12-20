import type { GeoPoint } from '../../data/map.ts'

/**
 * The whole world on one sheet, in Mercator's projection of 1569: the chart
 * sailors of the time steered by. A course of one compass bearing is a
 * straight line on it. The poles are cut off; the sheet runs from the
 * North Cape to Cape Horn.
 */
export const MAP_BOUNDS = { west: -180, east: 180, south: -58, north: 72 } as const

/**
 * SVG units per degree of longitude. Chosen so that around 45° north, the
 * middle of Europe, a degree of latitude is 20 units, as on the old
 * European sheet: ports, ships and names keep their size there.
 */
const LON_SCALE = 20 * Math.cos((45 * Math.PI) / 180)

const RADIANS = Math.PI / 180

/** Mercator's stretched latitude, in degrees of longitude from the equator. */
const mercator = (lat: number): number =>
  Math.log(Math.tan(Math.PI / 4 + (lat * RADIANS) / 2)) / RADIANS

const inverseMercator = (stretched: number): number =>
  (2 * Math.atan(Math.exp(stretched * RADIANS)) - Math.PI / 2) / RADIANS

const TOP = mercator(MAP_BOUNDS.north)

export const MAP_WIDTH = Math.round((MAP_BOUNDS.east - MAP_BOUNDS.west) * LON_SCALE)
export const MAP_HEIGHT = Math.round((TOP - mercator(MAP_BOUNDS.south)) * LON_SCALE)

export type MapPoint = { x: number; y: number }

export const project = ({ lat, lon }: GeoPoint): MapPoint => ({
  x: (lon - MAP_BOUNDS.west) * LON_SCALE,
  y: (TOP - mercator(lat)) * LON_SCALE,
})

/** Heading on the drawn map in degrees clockwise from up. */
export const mapHeading = (from: MapPoint, to: MapPoint): number =>
  ((Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI + 360) % 360

/** The inverse of `project`: a point on the drawn map back to degrees. */
export const unproject = ({ x, y }: MapPoint): GeoPoint => ({
  lat: inverseMercator(TOP - y / LON_SCALE),
  lon: MAP_BOUNDS.west + x / LON_SCALE,
})

/**
 * Map units per nautical mile around a point. Mercator keeps shapes true
 * but stretches everything away from the equator, so a mile is longer on
 * the sheet in the north than in the tropics.
 */
export const unitsPerMileAt = (point: MapPoint): number =>
  LON_SCALE / 60 / Math.cos(unproject(point).lat * RADIANS)

/**
 * How far to move a point that has sailed past the chart's Pacific edge to
 * bring it back on the sheet: one chart width either way, or none.
 */
export const chartShift = (x: number): number =>
  x >= MAP_WIDTH ? -MAP_WIDTH : x < 0 ? MAP_WIDTH : 0

/**
 * The shifts at which a line must also be drawn so the part of it beyond
 * an edge shows on the other side: a course across the Pacific is drawn
 * twice, each copy cut off at the sheet's edge.
 */
export const chartCopies = (points: readonly MapPoint[]): number[] => [
  0,
  ...(points.some(({ x }) => x >= MAP_WIDTH) ? [-MAP_WIDTH] : []),
  ...(points.some(({ x }) => x < 0) ? [MAP_WIDTH] : []),
]
