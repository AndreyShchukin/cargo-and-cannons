import { MAP_HEIGHT, MAP_WIDTH, type MapPoint } from './projection.ts'

/**
 * The part of the map on screen, in map units (an SVG viewBox). It always
 * has the screen's proportions and lies wholly on the sheet, so the map
 * fills the window edge to edge at every zoom.
 */
export type MapView = { x: number; y: number; width: number; height: number }

/**
 * The waters ships sail, in map units: Europe and the Mediterranean, the
 * size of the old European sheet. The map opens this far out, and lets you
 * come four times closer than that.
 */
const SAILING_SHEET = { width: 1131, height: 840 } as const

/** How much closer than the opening view the map can zoom. */
const CLOSEST = 4

/** The map's own proportions; a view this shape shows the whole sheet. */
export const MAP_ASPECT = MAP_WIDTH / MAP_HEIGHT

export const FULL_VIEW: MapView = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT }

const MAP_MIDDLE: MapPoint = { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 }

/** This near the screen's edge the ship is lost under the plates and papers. */
const EDGE_SHARE = 0.2

const aspectOf = (view: MapView): number => view.width / view.height

/** Widest view of this shape that still lies wholly on the sheet. */
const coverWidth = (aspect: number): number => Math.min(MAP_WIDTH, MAP_HEIGHT * aspect)

/** Width of the view the map opens with: the sailing waters filling the screen. */
const openingWidth = (aspect: number): number =>
  Math.min(SAILING_SHEET.width, SAILING_SHEET.height * aspect)

/** How close the view can come on a screen of this shape (1 is the whole world). */
export const maxZoom = (aspect: number): number =>
  (coverWidth(aspect) / openingWidth(aspect)) * CLOSEST

/** How close the view is, 1 being as far out as a screen of its shape allows. */
export const zoomOf = (view: MapView): number => coverWidth(aspectOf(view)) / view.width

/** Keeps the view on the sheet, so no edge of the map ever shows. */
const clampToMap = (view: MapView): MapView => ({
  ...view,
  x: Math.min(MAP_WIDTH - view.width, Math.max(0, view.x)),
  y: Math.min(MAP_HEIGHT - view.height, Math.max(0, view.y)),
})

const viewAround = (centre: MapPoint, width: number, aspect: number): MapView => {
  const height = width / aspect
  return clampToMap({ x: centre.x - width / 2, y: centre.y - height / 2, width, height })
}

/** The view the map opens with: the sailing waters around `centre`. */
export const openingView = (aspect: number, centre: MapPoint, screenWidth?: number): MapView => {
  const width = openingWidth(aspect)
  // Short screens still need the local chart with legible port names, not the world overview.
  const readable = screenWidth ? Math.max(width / CLOSEST, screenWidth / 0.88) : width
  return viewAround(centre, Math.min(width, readable), aspect)
}

/**
 * The farthest-out view for a screen of `aspect` (width / height),
 * centred on `centre` as far as the edges of the sheet allow.
 */
export const fullView = (aspect: number, centre: MapPoint = MAP_MIDDLE): MapView =>
  viewAround(centre, coverWidth(aspect), aspect)

/** The same spot and zoom on a screen of another shape, as after a resize. */
export const fitView = (view: MapView, aspect: number): MapView => {
  const zoom = Math.min(maxZoom(aspect), zoomOf(view))
  const centre = { x: view.x + view.width / 2, y: view.y + view.height / 2 }
  return viewAround(centre, coverWidth(aspect) / zoom, aspect)
}

/** A browser toolbar can change just the available height. Keep the same chart
 * scale and top edge in that case. A rotation still fits the whole new shape. */
export const resizeView = (view: MapView, previousWidth: number, box: Box): MapView => {
  const aspect = box.width / box.height
  if (box.width !== previousWidth) return fitView(view, aspect)
  const width = Math.max(openingWidth(aspect) / CLOSEST, Math.min(view.width, coverWidth(aspect)))
  return clampToMap({ x: view.x, y: view.y, width, height: width / aspect })
}

/** Whether a map point lies well inside the view, not hugging its edge. */
const showsWell = (view: MapView, { x, y }: MapPoint): boolean => {
  const inset = { x: view.width * EDGE_SHARE, y: view.height * EDGE_SHARE }
  return (
    x >= view.x + inset.x &&
    x <= view.x + view.width - inset.x &&
    y >= view.y + inset.y &&
    y <= view.y + view.height - inset.y
  )
}

/** A height change beyond this share of the old height is no browser toolbar. */
const TURN_SHARE = 0.25

/** The phone is being turned. An iPhone may tell its new width and height one after the other. */
const isTurning = (view: MapView, previousWidth: number, box: Box): boolean => {
  const previousHeight = previousWidth / aspectOf(view)
  return (
    box.width !== previousWidth ||
    Math.abs(box.height - previousHeight) > previousHeight * TURN_SHARE
  )
}

/** Turning the phone must not lose the ship: a view that showed her before still shows her after. */
export const keepInView = (before: MapView, after: MapView, ship: MapPoint): MapView =>
  covers(before, { ...ship, width: 0, height: 0 }) && !showsWell(after, ship)
    ? viewAround(ship, after.width, aspectOf(after))
    : after

/** Zoom by `factor` (>1 closer) keeping `focus` (map units) under the same screen spot. */
export const zoomAt = (view: MapView, factor: number, focus: MapPoint): MapView => {
  const aspect = aspectOf(view)
  const zoom = Math.min(maxZoom(aspect), Math.max(1, zoomOf(view) * factor))
  const width = coverWidth(aspect) / zoom
  const height = width / aspect
  const fx = (focus.x - view.x) / view.width
  const fy = (focus.y - view.y) / view.height
  return clampToMap({ x: focus.x - fx * width, y: focus.y - fy * height, width, height })
}

/** Each zoom stage is this much closer than the one before it. */
/**
 * The few fixed zooms a player can be at: the whole world, the sailing chart the game
 * opens on, and two closer looks at coasts and ports, each twice as close.
 */
export const zoomStages = (aspect: number): number[] => {
  const sailing = maxZoom(aspect) / CLOSEST
  const closer = [sailing, sailing * 2, sailing * 4]
  return [1, ...closer.filter((stage) => stage > 1.1)]
}

/** The stage nearest to `view`'s zoom, keeping `focus` under the same screen spot. */
export const snapToStage = (view: MapView, focus: MapPoint): MapView => {
  const zoom = zoomOf(view)
  const nearest = zoomStages(aspectOf(view)).reduce((best, stage) =>
    Math.abs(Math.log(stage / zoom)) < Math.abs(Math.log(best / zoom)) ? stage : best,
  )
  return Math.abs(nearest / zoom - 1) < 0.001 ? view : zoomAt(view, nearest / zoom, focus)
}

/**
 * One stage closer (+1) or farther (-1) than `view`, keeping `focus` under the
 * same screen spot; the view itself when it is already at the end.
 */
export const zoomStep = (view: MapView, direction: 1 | -1, focus: MapPoint): MapView => {
  const zoom = zoomOf(view)
  const stages = zoomStages(aspectOf(view))
  const next =
    direction > 0
      ? stages.find((stage) => stage > zoom * 1.001)
      : stages.findLast((stage) => stage < zoom / 1.001)
  return next === undefined ? view : zoomAt(view, next / zoom, focus)
}

/** Zoom around the middle of what is on screen (for the + and − buttons). */
export const zoomCentre = (view: MapView, factor: number): MapView =>
  zoomAt(view, factor, { x: view.x + view.width / 2, y: view.y + view.height / 2 })

/** Move the view by a drag of (dx, dy) in map units. */
export const panBy = (view: MapView, dx: number, dy: number): MapView =>
  clampToMap({ ...view, x: view.x - dx, y: view.y - dy })

/** The visible rectangle and the slightly larger SVG already painted at its scale. */
export type MapCamera = { view: MapView; sheet: MapView }

export const covers = (sheet: MapView, view: MapView) =>
  view.x >= sheet.x &&
  view.x + view.width <= sheet.x + sheet.width &&
  view.y >= sheet.y &&
  view.y + view.height <= sheet.y + sheet.height

/** A settled zoom has fresh labels, hit targets and tiles at its exact scale. */
export const moveCamera = (camera: MapCamera, view: MapView, boxWidth: number): MapCamera => {
  const { sheet, view: previous } = camera
  // Keep a margin after a zoom too, so the next wheel turn out can stretch what is drawn.
  if (previous.width !== view.width || previous.height !== view.height) {
    return bufferedCamera(view, boxWidth)
  }
  if (previous.x === view.x && previous.y === view.y) return camera
  if (covers(sheet, view)) return { view, sheet }
  return bufferedCamera(view, boxWidth)
}

/** Extra chart drawn on each side, so a quick flick seldom runs past it and forces a redraw. */
const BUFFER_SHARE = 0.4
const BUFFER_PIXELS = 320
/** Share of the screen of extra chart on each side of a wide screen. */
const STAGE_MARGIN = 0.21

/** At most 40% on each side and 320 CSS pixels of extra chart, including during a pinch. */
export const bufferedCamera = (view: MapView, boxWidth: number): MapCamera => {
  // Wide screens keep a wider margin, so a short pan seldom needs a redraw.
  const pixels = Math.max(BUFFER_PIXELS, boxWidth * STAGE_MARGIN)
  const limit = (pixels * view.width) / Math.max(1, boxWidth)
  const width = Math.min(MAP_WIDTH, view.width + 2 * Math.min(view.width * BUFFER_SHARE, limit))
  const height = Math.min(MAP_HEIGHT, view.height + 2 * Math.min(view.height * BUFFER_SHARE, limit))
  return {
    view,
    sheet: clampToMap({
      x: view.x - (width - view.width) / 2,
      y: view.y - (height - view.height) / 2,
      width,
      height,
    }),
  }
}

/** As browser bars slide, expose the existing margin without stretching the SVG. */
export const resizeCamera = (
  camera: MapCamera,
  view: MapView,
  previousWidth: number,
  box: Box,
  ship?: MapPoint,
) => {
  const isTurn = isTurning(view, previousWidth, box)
  const fitted = isTurn ? fitView(view, box.width / box.height) : resizeView(view, previousWidth, box)
  const next = ship && isTurn ? keepInView(view, fitted, ship) : fitted
  if (box.width === previousWidth && camera.view.width === next.width && covers(camera.sheet, next)) {
    return { view: next, sheet: camera.sheet }
  }
  return bufferedCamera(next, box.width)
}

/** Keep the current raster through a gesture while it covers the view. Limit magnification
 * so a long pinch does not keep stretching low-resolution tiles or distant labels. */
export const canReuseSheet = (camera: MapCamera, next: MapView, maxStretch = 1.8): boolean =>
  camera.view.width <= next.width * maxStretch && covers(camera.sheet, next)

/** The layer's CSS size stays fixed. Offsets are fractions of its unscaled dimensions. */
export const sheetTransform = ({ view, sheet }: MapCamera, next: MapView): string => {
  const dx = (100 * (sheet.x - next.x)) / sheet.width
  const dy = (100 * (sheet.y - next.y)) / sheet.height
  const offset = `translate3d(${dx}%, ${dy}%, 0)`
  return view.width === next.width ? offset : `scale(${view.width / next.width}) ${offset}`
}

export const sheetStyle = (camera: MapCamera) => {
  const { view, sheet } = camera
  return {
    width: `${(100 * sheet.width) / view.width}%`,
    aspectRatio: sheet.width / sheet.height,
    transform: sheetTransform(camera, view),
  }
}

export const viewBoxOf = ({ x, y, width, height }: MapView): string =>
  `${x} ${y} ${width} ${height}`

/** Where a map point shows inside the map's box, as fractions (0–1) of its size. */
export const screenFraction = (view: MapView, point: MapPoint): MapPoint => ({
  x: (point.x - view.x) / view.width,
  y: (point.y - view.y) / view.height,
})

type Pixel = { x: number; y: number }
type Box = { width: number; height: number }

const middleOf = (a: Pixel, b: Pixel): Pixel => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/**
 * Two fingers moved from `before` to `after` (pixels inside a box of `box`):
 * the map stretches by how far they spread and follows their middle, so the
 * spot between the fingers stays between them.
 */
export const pinchBy = (
  view: MapView,
  before: readonly [Pixel, Pixel],
  after: readonly [Pixel, Pixel],
  box: Box,
): MapView => {
  const spanBefore = Math.hypot(before[1].x - before[0].x, before[1].y - before[0].y)
  const spanAfter = Math.hypot(after[1].x - after[0].x, after[1].y - after[0].y)
  if (spanBefore < 1 || box.width <= 0 || box.height <= 0) return view
  const from = middleOf(...before)
  const to = middleOf(...after)
  const focus = {
    x: view.x + (from.x / box.width) * view.width,
    y: view.y + (from.y / box.height) * view.height,
  }
  const zoomed = zoomAt(view, spanAfter / spanBefore, focus)
  const unitsPerPixel = zoomed.width / box.width
  return panBy(zoomed, (to.x - from.x) * unitsPerPixel, (to.y - from.y) * unitsPerPixel)
}
