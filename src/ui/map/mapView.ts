import { MAP_HEIGHT, MAP_WIDTH, type MapPoint } from './projection.ts'

/** The part of the map on screen, in map units (an SVG viewBox). */
export type MapView = { x: number; y: number; width: number; height: number }

export const MAX_ZOOM = 4

export const FULL_VIEW: MapView = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT }

export const zoomOf = (view: MapView): number => MAP_WIDTH / view.width

/** Keeps the view inside the map, so the sheet never slides off screen. */
const clampToMap = (view: MapView): MapView => ({
  ...view,
  x: Math.min(MAP_WIDTH - view.width, Math.max(0, view.x)),
  y: Math.min(MAP_HEIGHT - view.height, Math.max(0, view.y)),
})

/** Zoom by `factor` (>1 closer) keeping `focus` (map units) under the same screen spot. */
export const zoomAt = (view: MapView, factor: number, focus: MapPoint): MapView => {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, zoomOf(view) * factor))
  const width = MAP_WIDTH / zoom
  const height = MAP_HEIGHT / zoom
  const fx = (focus.x - view.x) / view.width
  const fy = (focus.y - view.y) / view.height
  return clampToMap({ x: focus.x - fx * width, y: focus.y - fy * height, width, height })
}

/** Zoom around the middle of what is on screen (for the + and − buttons). */
export const zoomCentre = (view: MapView, factor: number): MapView =>
  zoomAt(view, factor, { x: view.x + view.width / 2, y: view.y + view.height / 2 })

/** Move the view by a drag of (dx, dy) in map units. */
export const panBy = (view: MapView, dx: number, dy: number): MapView =>
  clampToMap({ ...view, x: view.x - dx, y: view.y - dy })

export const viewBoxOf = ({ x, y, width, height }: MapView): string =>
  `${x} ${y} ${width} ${height}`

/** Where a map point shows inside the map's box, as fractions (0–1) of its size. */
export const screenFraction = (view: MapView, point: MapPoint): MapPoint => ({
  x: (point.x - view.x) / view.width,
  y: (point.y - view.y) / view.height,
})
