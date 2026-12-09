import { MAP_HEIGHT, MAP_WIDTH, type MapPoint } from './projection.ts'

/**
 * The part of the map on screen, in map units (an SVG viewBox). It always
 * has the screen's proportions, so the map fills the window without bars.
 */
export type MapView = { x: number; y: number; width: number; height: number }

export const MAX_ZOOM = 4

/** The map's own proportions; a view this shape shows the whole sheet. */
export const MAP_ASPECT = MAP_WIDTH / MAP_HEIGHT

export const FULL_VIEW: MapView = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT }

const aspectOf = (view: MapView): number => view.width / view.height

/** Widest view of this shape that still lies wholly on the sheet. */
const coverWidth = (aspect: number): number => Math.min(MAP_WIDTH, MAP_HEIGHT * aspect)

/** Narrowest view of this shape that shows the whole sheet, with the table around it. */
const containWidth = (aspect: number): number => Math.max(MAP_WIDTH, MAP_HEIGHT * aspect)

/** How close the view is: 1 fills the screen with map, below 1 shows the table around it. */
export const zoomOf = (view: MapView): number => coverWidth(aspectOf(view)) / view.width

/** The farthest-out zoom for a screen of this shape: the whole sheet in view. */
const minZoom = (aspect: number): number => coverWidth(aspect) / containWidth(aspect)

/** Is the whole sheet already in view? */
export const showsWholeMap = (view: MapView): boolean =>
  view.width >= MAP_WIDTH - 1e-6 && view.height >= MAP_HEIGHT - 1e-6

/** Share of a screen left empty around the sheet that still opens on the whole map. */
const MAX_OPENING_MARGIN = 0.3

/**
 * How far past the edge of the sheet the view may slide, as a share of the
 * view, so a port under a card laid over the map can be dragged clear.
 */
export const PAN_SLACK = 0.2

const clampAxis = (start: number, size: number, sheet: number): number => {
  const slack = size * PAN_SLACK
  return Math.min(
    Math.max(0, sheet - size) + slack,
    Math.max(Math.min(0, sheet - size) - slack, start),
  )
}

/** Keeps the view on the map, give or take a little slack at the edges. */
const clampToMap = (view: MapView): MapView => ({
  ...view,
  x: clampAxis(view.x, view.width, MAP_WIDTH),
  y: clampAxis(view.y, view.height, MAP_HEIGHT),
})

/** Without slack: where a view centred on a point stops at the edges of the sheet. */
const snapAxis = (start: number, size: number, sheet: number): number =>
  size >= sheet ? (sheet - size) / 2 : Math.min(sheet - size, Math.max(0, start))

const viewAround = (centre: MapPoint, width: number, aspect: number): MapView => {
  const height = width / aspect
  return {
    x: snapAxis(centre.x - width / 2, width, MAP_WIDTH),
    y: snapAxis(centre.y - height / 2, height, MAP_HEIGHT),
    width,
    height,
  }
}

/** The whole sheet on a screen of `aspect` (width / height). */
export const fullView = (aspect: number): MapView =>
  viewAround({ x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 }, containWidth(aspect), aspect)

/**
 * The view the game opens on: the whole sheet when the screen is close to
 * its shape, else a screen filled with map, centred on `centre` as far as
 * the edges of the sheet allow (a phone held upright).
 */
export const openingView = (aspect: number, centre: MapPoint): MapView =>
  1 - minZoom(aspect) <= MAX_OPENING_MARGIN
    ? fullView(aspect)
    : viewAround(centre, coverWidth(aspect), aspect)

/** The same spot and zoom on a screen of another shape, as after a resize. */
export const fitView = (view: MapView, aspect: number): MapView => {
  const zoom = zoomOf(view)
  const centre = { x: view.x + view.width / 2, y: view.y + view.height / 2 }
  return viewAround(centre, coverWidth(aspect) / zoom, aspect)
}

/** Zoom by `factor` (>1 closer) keeping `focus` (map units) under the same screen spot. */
export const zoomAt = (view: MapView, factor: number, focus: MapPoint): MapView => {
  const aspect = aspectOf(view)
  const zoom = Math.min(MAX_ZOOM, Math.max(minZoom(aspect), zoomOf(view) * factor))
  const width = coverWidth(aspect) / zoom
  const height = width / aspect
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
