import type { GeoPoint } from '../data/map.ts'
import {
  cellAt,
  cellCentre,
  nearestWaterCell,
  neighbourCells,
  seaGrid,
  type SeaGrid,
} from './seaGrid.ts'
import { distanceBetween } from './travel.ts'

/** A way across open water: the polyline a ship sails and its length in nautical miles. */
export type SeaPath = {
  points: readonly GeoPoint[]
  distance: number
}

/**
 * Extra cost of sailing a cell this many steps from land, as a share of its
 * length. Ships keep a few miles off the coast unless the sea is narrow.
 */
const COAST_PENALTY: Readonly<Record<number, number>> = { 1: 0.6, 2: 0.25, 3: 0.1 }

/** Straight stretches keep at least this many cells from land, except near their ends. */
const CLEARANCE = 2

/** A min-heap of cells keyed by estimated total cost. */
class OpenSet {
  private cells: number[] = []
  private keys: number[] = []

  get size(): number {
    return this.cells.length
  }

  push(cell: number, key: number): void {
    this.cells.push(cell)
    this.keys.push(key)
    let i = this.cells.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if ((this.keys[parent] ?? 0) <= key) break
      this.swap(i, parent)
      i = parent
    }
  }

  pop(): number | undefined {
    const top = this.cells[0]
    const lastCell = this.cells.pop()
    const lastKey = this.keys.pop()
    if (this.cells.length === 0 || lastCell === undefined || lastKey === undefined) return top
    this.cells[0] = lastCell
    this.keys[0] = lastKey
    let i = 0
    for (;;) {
      const left = i * 2 + 1
      const right = left + 1
      let smallest = i
      if (left < this.keys.length && (this.keys[left] ?? 0) < (this.keys[smallest] ?? 0))
        smallest = left
      if (right < this.keys.length && (this.keys[right] ?? 0) < (this.keys[smallest] ?? 0))
        smallest = right
      if (smallest === i) break
      this.swap(i, smallest)
      i = smallest
    }
    return top
  }

  private swap(a: number, b: number): void {
    const cell = this.cells[a] ?? 0
    const key = this.keys[a] ?? 0
    this.cells[a] = this.cells[b] ?? 0
    this.keys[a] = this.keys[b] ?? 0
    this.cells[b] = cell
    this.keys[b] = key
  }
}

const stepCost = (grid: SeaGrid, from: number, to: number): number => {
  const length = distanceBetween(cellCentre(grid, from), cellCentre(grid, to))
  return length * (1 + (COAST_PENALTY[grid.coastDistance[to] ?? 0] ?? 0))
}

/** A* over open-water cells, 8 ways. */
const searchCells = (grid: SeaGrid, start: number, goal: number): number[] | undefined => {
  const goalCentre = cellCentre(grid, goal)
  const cost = new Float64Array(grid.water.length).fill(Infinity)
  const previous = new Int32Array(grid.water.length).fill(-1)
  const closed = new Uint8Array(grid.water.length)
  const open = new OpenSet()
  cost[start] = 0
  open.push(start, 0)
  while (open.size > 0) {
    const cell = open.pop()
    if (cell === undefined) break
    if (cell === goal) break
    if (closed[cell]) continue
    closed[cell] = 1
    const here = cost[cell] ?? Infinity
    for (const next of neighbourCells(grid, cell)) {
      if (!grid.water[next] || closed[next]) continue
      const through = here + stepCost(grid, cell, next)
      if (through >= (cost[next] ?? Infinity)) continue
      cost[next] = through
      previous[next] = cell
      open.push(next, through + distanceBetween(cellCentre(grid, next), goalCentre))
    }
  }
  if (start !== goal && previous[goal] === -1) return undefined
  const cells = [goal]
  for (let cell = previous[goal] ?? -1; cell !== -1; cell = previous[cell] ?? -1)
    cells.unshift(cell)
  return cells
}

const cellSteps = (grid: SeaGrid, a: number, b: number): number => {
  const dc = Math.abs((a % grid.cols) - (b % grid.cols))
  const dr = Math.abs(Math.floor(a / grid.cols) - Math.floor(b / grid.cols))
  return Math.max(dc, dr)
}

/**
 * True when a straight line between two cells crosses only open water, at
 * least CLEARANCE cells from land except close to the voyage's own start and
 * end, which may lie in a harbour or a narrow strait.
 */
const isClearLine = (
  grid: SeaGrid,
  a: number,
  b: number,
  ends: readonly [number, number],
): boolean => {
  const from = cellCentre(grid, a)
  const to = cellCentre(grid, b)
  const span = Math.hypot(to.lat - from.lat, to.lon - from.lon)
  const steps = Math.max(1, Math.ceil(span / (grid.cellDegrees / 3)))
  for (let s = 1; s < steps; s++) {
    const cell = cellAt(grid, {
      lat: from.lat + ((to.lat - from.lat) * s) / steps,
      lon: from.lon + ((to.lon - from.lon) * s) / steps,
    })
    if (cell === undefined || !grid.water[cell]) return false
    const nearEnd =
      Math.min(cellSteps(grid, cell, ends[0]), cellSteps(grid, cell, ends[1])) <= CLEARANCE + 1
    if (!nearEnd && (grid.coastDistance[cell] ?? 0) < CLEARANCE) return false
  }
  return true
}

/** Straightens a staircase of cells into long open-water legs (string pulling). */
const straighten = (grid: SeaGrid, cells: readonly number[]): number[] => {
  const first = cells[0]
  const last = cells.at(-1)
  if (first === undefined || last === undefined) return []
  const ends = [first, last] as const
  const turns = [first]
  let anchor = 0
  while (anchor < cells.length - 1) {
    let reach = anchor + 1
    const from = cells[anchor] ?? first
    while (reach + 1 < cells.length && isClearLine(grid, from, cells[reach + 1] ?? first, ends))
      reach++
    turns.push(cells[reach] ?? first)
    anchor = reach
  }
  return turns
}

const pathLength = (points: readonly GeoPoint[]): number =>
  points.slice(1).reduce((sum, point, i) => sum + distanceBetween(points[i] ?? point, point), 0)

/**
 * The shortest sensible way by sea between two points anywhere on the map.
 * Points on the shore (ports, clicks just inland) start from the nearest
 * open water. Undefined when either end is far inland or the waters do not
 * connect.
 */
export const findSeaPath = (
  from: GeoPoint,
  to: GeoPoint,
  grid: SeaGrid = seaGrid(),
): SeaPath | undefined => {
  const key = `${from.lat},${from.lon}>${to.lat},${to.lon}`
  const cache = cacheFor(grid)
  if (cache.has(key)) return cache.get(key)
  const path = searchPath(from, to, grid)
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value ?? '')
  cache.set(key, path)
  return path
}

/** Recent paths per grid: the map asks for the same ones on every hover and redraw. */
const CACHE_SIZE = 64
const caches = new WeakMap<SeaGrid, Map<string, SeaPath | undefined>>()

const cacheFor = (grid: SeaGrid): Map<string, SeaPath | undefined> => {
  const existing = caches.get(grid)
  if (existing) return existing
  const created = new Map<string, SeaPath | undefined>()
  caches.set(grid, created)
  return created
}

const searchPath = (from: GeoPoint, to: GeoPoint, grid: SeaGrid): SeaPath | undefined => {
  const start = nearestWaterCell(grid, from)
  const goal = nearestWaterCell(grid, to)
  if (start === undefined || goal === undefined) return undefined
  const cells = searchCells(grid, start, goal)
  if (!cells) return undefined
  const inner = straighten(grid, cells).map((cell) => cellCentre(grid, cell))
  const points = [from, ...inner, to]
  return { points, distance: pathLength(points) }
}
