import type { GeoPoint } from '../data/map.ts'
import { SEA_GRID } from '../data/seaGrid.ts'
import { WORLD_SEA_GRID } from '../data/worldSeaGrid.ts'
import { onChart, wrapLongitude } from './travel.ts'

/** Open water on a regular lat/lon grid; cell = row * cols + col, row 0 in the south. */
export type SeaGrid = {
  west: number
  south: number
  cellDegrees: number
  cols: number
  rows: number
  /** 1 for open water, 0 for land. */
  water: Uint8Array
  /** Steps (8-way) to the nearest land cell, capped; 0 on land. */
  coastDistance: Uint8Array
  /** Whether the grid girdles the globe: its east edge joins its west one across the Pacific. */
  wraps: boolean
}

const COAST_DISTANCE_CAP = 8

const decodeRuns = (runs: string, size: number): Uint8Array => {
  const water = new Uint8Array(size)
  let index = 0
  let value = 1
  for (const run of runs.split(',')) {
    const length = parseInt(run, 36)
    if (value) water.fill(1, index, index + length)
    index += length
    value = 1 - value
  }
  if (index !== size) throw new Error(`Sea grid has ${index} cells, expected ${size}`)
  return water
}

const neighbours8 = (cols: number, rows: number, cell: number, wraps: boolean): number[] => {
  const col = cell % cols
  const row = (cell - col) / cols
  const result: number[] = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const c = wraps ? (col + dc + cols) % cols : col + dc
      const r = row + dr
      if (c >= 0 && r >= 0 && c < cols && r < rows) result.push(r * cols + c)
    }
  }
  return result
}

/** Breadth-first from every land cell, so ships can keep a little off the coast. */
const measureCoastDistance = (
  water: Uint8Array,
  cols: number,
  rows: number,
  wraps: boolean,
): Uint8Array => {
  const distance = new Uint8Array(water.length).fill(COAST_DISTANCE_CAP)
  let frontier: number[] = []
  water.forEach((isWater, cell) => {
    if (isWater) return
    distance[cell] = 0
    frontier.push(cell)
  })
  for (let step = 1; step < COAST_DISTANCE_CAP && frontier.length > 0; step++) {
    const next: number[] = []
    for (const cell of frontier) {
      for (const n of neighbours8(cols, rows, cell, wraps)) {
        if ((distance[n] ?? 0) <= step) continue
        distance[n] = step
        next.push(n)
      }
    }
    frontier = next
  }
  return distance
}

type EncodedGrid = {
  west: number
  south: number
  cellDegrees: number
  cols: number
  rows: number
  runs: string
}

const decodeGrid = ({ west, south, cellDegrees, cols, rows, runs }: EncodedGrid): SeaGrid => {
  const water = decodeRuns(runs, cols * rows)
  const wraps = Math.abs(cols * cellDegrees - 360) < 1e-9
  return {
    west,
    south,
    cellDegrees,
    cols,
    rows,
    water,
    coastDistance: measureCoastDistance(water, cols, rows, wraps),
    wraps,
  }
}

let cached: SeaGrid | undefined
let cachedWorld: SeaGrid | undefined

/** The waters of Europe and the Mediterranean in fine cells, decoded once on first use. */
export const seaGrid = (): SeaGrid => {
  cached ??= decodeGrid(SEA_GRID)
  return cached
}

/** Every ocean in coarse cells, for voyages beyond Europe; decoded once on first use. */
export const worldSeaGrid = (): SeaGrid => {
  cachedWorld ??= decodeGrid(WORLD_SEA_GRID)
  return cachedWorld
}

/** Whether a point lies on the fine grid of Europe's waters. */
export const isOnGrid = (grid: SeaGrid, point: GeoPoint): boolean =>
  cellAt(grid, point) !== undefined

export const neighbourCells = (grid: SeaGrid, cell: number): number[] =>
  neighbours8(grid.cols, grid.rows, cell, grid.wraps)

/** The cell a point lies in, or undefined off the map. */
export const cellAt = (grid: SeaGrid, point: GeoPoint): number | undefined => {
  const { lat, lon } = grid.wraps ? onChart(point) : point
  const col = Math.floor((lon - grid.west) / grid.cellDegrees)
  const row = Math.floor((lat - grid.south) / grid.cellDegrees)
  if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return undefined
  return row * grid.cols + col
}

export const cellCentre = (grid: SeaGrid, cell: number): GeoPoint => {
  const col = cell % grid.cols
  const row = (cell - col) / grid.cols
  return {
    lat: grid.south + (row + 0.5) * grid.cellDegrees,
    lon: grid.west + (col + 0.5) * grid.cellDegrees,
  }
}

export const isWaterCell = (grid: SeaGrid, cell: number | undefined): boolean =>
  cell !== undefined && grid.water[cell] === 1

export const isAtSea = (grid: SeaGrid, point: GeoPoint): boolean =>
  isWaterCell(grid, cellAt(grid, point))

/**
 * The nearest open-water cell to a point, searching outwards ring by ring
 * up to `maxSteps` cells. Ports and clicks near the shore snap to it.
 * `accept` can rule cells out, such as water cut off from the voyage's goal.
 */
export const nearestWaterCell = (
  grid: SeaGrid,
  point: GeoPoint,
  maxSteps = 6,
  accept: (cell: number) => boolean = () => true,
): number | undefined => {
  const col = Math.floor(((grid.wraps ? onChart(point) : point).lon - grid.west) / grid.cellDegrees)
  const row = Math.floor((point.lat - grid.south) / grid.cellDegrees)
  let best: number | undefined
  let bestDistance = Infinity
  for (let ring = 0; ring <= maxSteps && best === undefined; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue
        const c = grid.wraps ? (col + dc + grid.cols) % grid.cols : col + dc
        const r = row + dr
        if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) continue
        const cell = r * grid.cols + c
        if (!grid.water[cell] || !accept(cell)) continue
        const centre = cellCentre(grid, cell)
        const d = Math.hypot(centre.lat - point.lat, wrapLongitude(centre.lon - point.lon))
        if (d < bestDistance) {
          bestDistance = d
          best = cell
        }
      }
    }
  }
  return best
}
