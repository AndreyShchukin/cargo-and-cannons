import type { MapView } from './mapView.ts'
import { MAP_HEIGHT, MAP_WIDTH } from './projection.ts'

/**
 * The painted base of the chart is too big for a phone as one picture, so
 * scripts/build-basemap.py cuts it into tiles at two levels of detail.
 * Only the tiles on screen are loaded, at the level the screen needs; a
 * small picture of the whole sheet always lies under them, so the paper is
 * never blank while a tile loads.
 */

/** Tile side in pixels, as in scripts/build-basemap.py. */
const TILE_PIXELS = 512

/** Pixels per map unit of each tiled level, finest last. */
const LEVELS = [1, 2] as const

const FINEST = 2

export type BasemapTile = {
  key: string
  href: string
  x: number
  y: number
  width: number
  height: number
}

/** Baked from public/map by scripts/bake-chart.py. */
const BASE = `${import.meta.env.BASE_URL}chart/`

export const OVERVIEW_HREF = `${BASE}overview.webp`

/**
 * Below this many screen pixels per map unit the small whole-sheet picture
 * is sharp enough on its own.
 */
const OVERVIEW_ENOUGH = 0.7

/** Tiles just off screen are loaded too, so a short drag shows no soft edge. */
const MARGIN_UNITS = 64

/**
 * The tiles to draw for `view` on a screen showing `pixelsPerUnit` device
 * pixels per map unit: none when the whole-sheet picture is enough.
 */
export const tilesFor = (view: MapView, pixelsPerUnit: number): BasemapTile[] => {
  if (pixelsPerUnit <= OVERVIEW_ENOUGH) return []
  const level = LEVELS.find((pixels) => pixels >= pixelsPerUnit * 0.75) ?? FINEST
  // Coarser tiles stay mounted under the finer ones, so crossing between levels while
  // zooming never drops to the blurry whole-sheet picture while the new tiles load.
  const coarser = LEVELS.filter((pixels) => pixels < level)
  return [...coarser.flatMap((pixels) => levelTiles(view, pixels)), ...levelTiles(view, level)]
}

const levelTiles = (view: MapView, level: number): BasemapTile[] => {
  const size = TILE_PIXELS / level
  const cols = Math.ceil(MAP_WIDTH / size)
  const rows = Math.ceil(MAP_HEIGHT / size)
  const first = (from: number) => Math.max(0, Math.floor((from - MARGIN_UNITS) / size))
  const last = (to: number, count: number) =>
    Math.min(count - 1, Math.floor((to + MARGIN_UNITS) / size))
  const tiles: BasemapTile[] = []
  for (let row = first(view.y); row <= last(view.y + view.height, rows); row++) {
    for (let col = first(view.x); col <= last(view.x + view.width, cols); col++) {
      const x = col * size
      const y = row * size
      tiles.push({
        key: `${level}/${col}-${row}`,
        href: `${BASE}${level}/${col}-${row}.webp`,
        x,
        y,
        width: Math.min(size, MAP_WIDTH - x),
        height: Math.min(size, MAP_HEIGHT - y),
      })
    }
  }
  return tiles
}

/**
 * Fetch and decode the tiles `view` will need, so they are ready to paint the
 * moment the chart is redrawn there. Settles even when a tile fails.
 */
export const preloadTiles = (view: MapView, pixelsPerUnit: number): Promise<void> =>
  Promise.all(
    tilesFor(view, pixelsPerUnit).map(({ href }) => {
      const picture = new Image()
      picture.src = href
      return picture.decode().catch(() => undefined)
    }),
  ).then(() => undefined)
