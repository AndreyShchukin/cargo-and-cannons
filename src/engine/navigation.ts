import type { GeoPoint } from '../data/map.ts'
import {
  cellAt,
  cellCentre,
  isAtSea,
  isOnGrid,
  nearestWaterCell,
  neighbourCells,
  seaGrid,
  worldSeaGrid,
  type SeaGrid,
} from './seaGrid.ts'
import { distanceBetween, wrapLongitude } from './travel.ts'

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

/**
 * A* over open-water cells, 8 ways. A `greed` above 1 leans on the straight
 * line to the goal: the way may come out a little longer, but far fewer
 * cells are searched, which keeps ocean crossings quick on a phone.
 */
const searchCells = (
  grid: SeaGrid,
  start: number,
  goal: number,
  greed = 1,
): number[] | undefined => {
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
      open.push(next, through + greed * distanceBetween(cellCentre(grid, next), goalCentre))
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

const RADIANS = Math.PI / 180
const mercatorY = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * RADIANS) / 2))
const latOfMercatorY = (y: number): number => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / RADIANS

/**
 * True when a straight line between two cells crosses only open water, at
 * least CLEARANCE cells from land except close to the voyage's own start and
 * end, which may lie in a harbour or a narrow strait. The line is straight on
 * the Mercator map, as it is drawn and sailed: a long leg bows poleward.
 */
const isClearLine = (
  grid: SeaGrid,
  a: number,
  b: number,
  ends: readonly [number, number],
): boolean => {
  const from = cellCentre(grid, a)
  const far = cellCentre(grid, b)
  // Across the Pacific edge the line runs on past 180°; cellAt brings it back onto the chart.
  const to = { lat: far.lat, lon: from.lon + wrapLongitude(far.lon - from.lon) }
  const span = Math.hypot(to.lat - from.lat, to.lon - from.lon)
  const steps = Math.max(1, Math.ceil(span / (grid.cellDegrees / 3)))
  const fromY = mercatorY(from.lat)
  const toY = mercatorY(to.lat)
  for (let s = 1; s < steps; s++) {
    const cell = cellAt(grid, {
      lat: latOfMercatorY(fromY + ((toY - fromY) * s) / steps),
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

/**
 * The turns of a path with their longitudes made continuous: a voyage across
 * the Pacific edge runs on past 180° (or below -180°) instead of jumping
 * across the chart, so the ship sails and the line is drawn straight through.
 */
const continuous = (points: readonly GeoPoint[]): GeoPoint[] => {
  let shift = 0
  return points.map((point, i) => {
    const previous = points[i - 1]
    if (previous) shift += Math.round((previous.lon - point.lon) / 360) * 360
    return shift === 0 ? point : { lat: point.lat, lon: point.lon + shift }
  })
}

const pathLength = (points: readonly GeoPoint[]): number =>
  points.slice(1).reduce((sum, point, i) => sum + distanceBetween(points[i] ?? point, point), 0)

/**
 * The shortest sensible way by sea between two points anywhere on the map.
 * Points on the shore (ports, clicks just inland) start from the nearest
 * open water. Undefined when either end is far inland or the waters do not
 * connect. Without a `grid` the voyage may cross every ocean: Europe's
 * waters are sailed on their fine grid, the rest on the coarse world grid.
 */
export const findSeaPath = (from: GeoPoint, to: GeoPoint, grid?: SeaGrid): SeaPath | undefined => {
  const key = `${from.lat},${from.lon}>${to.lat},${to.lon}`
  const cache = cacheFor(grid ?? WORLD)
  if (cache.has(key)) return cache.get(key)
  const path = grid ? searchPath(from, to, grid) : searchWorldPath(from, to)
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value ?? '')
  cache.set(key, path)
  return path
}

/** Recent paths per grid: the map asks for the same ones on every hover and redraw. */
const CACHE_SIZE = 64
const WORLD = {}
const caches = new WeakMap<object, Map<string, SeaPath | undefined>>()

const cacheFor = (owner: object): Map<string, SeaPath | undefined> => {
  const existing = caches.get(owner)
  if (existing) return existing
  const created = new Map<string, SeaPath | undefined>()
  caches.set(owner, created)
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

/** How hard ocean crossings lean on the straight line to the goal (see searchCells). */
const WORLD_GREED = 1.3

/** World cells are coarse: a point snaps to open water no further than this many of them. */
const WORLD_SNAP = 3

/**
 * A port on Europe's fine grid may sit far up a strait the world grid is too
 * coarse to show (Istanbul behind the Dardanelles): it joins the world's
 * water this many cells away, and the fine grid sails the stretch between.
 */
const EUROPE_SNAP = 16

/** Which body of water each cell belongs to: cells with the same label connect by sea. */
const basins = new WeakMap<SeaGrid, Int32Array>()

const basinsOf = (grid: SeaGrid): Int32Array => {
  const known = basins.get(grid)
  if (known) return known
  const label = new Int32Array(grid.water.length).fill(-1)
  let next = 0
  for (let first = 0; first < label.length; first++) {
    if (!grid.water[first] || label[first] !== -1) continue
    label[first] = next
    const queue = [first]
    while (queue.length > 0) {
      const cell = queue.pop() ?? first
      for (const near of neighbourCells(grid, cell)) {
        if (!grid.water[near] || label[near] !== -1) continue
        label[near] = next
        queue.push(near)
      }
    }
    next++
  }
  basins.set(grid, label)
  return label
}

/** World cells to start and end a voyage at, in one body of water. */
const worldEnds = (
  europe: SeaGrid,
  world: SeaGrid,
  from: GeoPoint,
  to: GeoPoint,
): { start: number; goal: number } | undefined => {
  const basin = basinsOf(world)
  const sameBasinAs = (cell: number | undefined) => (other: number) =>
    cell !== undefined && basin[other] === basin[cell]
  let start = nearestWaterCell(world, from, WORLD_SNAP)
  let goal = nearestWaterCell(world, to, WORLD_SNAP)
  if (start !== undefined && goal !== undefined && basin[start] === basin[goal]) return { start, goal }
  const isFineHarbour = (point: GeoPoint) => nearestWaterCell(europe, point) !== undefined
  if (goal !== undefined && isFineHarbour(from))
    start = nearestWaterCell(world, from, EUROPE_SNAP, sameBasinAs(goal))
  else if (start !== undefined && isFineHarbour(to))
    goal = nearestWaterCell(world, to, EUROPE_SNAP, sameBasinAs(start))
  return start === undefined || goal === undefined || basin[start] !== basin[goal]
    ? undefined
    : { start, goal }
}

/** A world cell hands over to Europe's fine grid only this many degrees inside its edge. */
const HANDOVER_MARGIN = 1

/** Whether a point lies well inside Europe's fine grid, on its open water. */
const isEuropeanWater = (europe: SeaGrid, point: GeoPoint): boolean =>
  isOnGrid(europe, { lat: point.lat - HANDOVER_MARGIN, lon: point.lon - HANDOVER_MARGIN }) &&
  isOnGrid(europe, { lat: point.lat + HANDOVER_MARGIN, lon: point.lon + HANDOVER_MARGIN }) &&
  isAtSea(europe, point)

/**
 * Of the world cells a voyage starts with, the last one from which Europe's
 * fine grid can take the ship on: the voyage's European stretch ends there.
 */
const handover = (europe: SeaGrid, world: SeaGrid, cells: readonly number[]): number => {
  let last = -1
  for (const [i, cell] of cells.entries()) {
    const centre = cellCentre(world, cell)
    if (!isOnGrid(europe, centre)) break
    if (isEuropeanWater(europe, centre)) last = i
  }
  return last
}

/** Europe's fine stretch from a point to a world cell, or undefined when the fine grid has none. */
const fineStretch = (europe: SeaGrid, from: GeoPoint, to: GeoPoint): GeoPoint[] | undefined =>
  searchPath(from, to, europe)?.points.slice()

const searchWorldPath = (from: GeoPoint, to: GeoPoint): SeaPath | undefined => {
  const europe = seaGrid()
  if (isOnGrid(europe, from) && isOnGrid(europe, to)) {
    const european = searchPath(from, to, europe)
    if (european) return european
  }
  const world = worldSeaGrid()
  const ends = worldEnds(europe, world, from, to)
  if (!ends) return undefined
  const { start, goal } = ends
  const cells = searchCells(world, start, goal, WORLD_GREED)
  if (!cells) return undefined

  let head: GeoPoint[] = [from]
  let first = 0
  const out = isOnGrid(europe, from) ? handover(europe, world, cells) : -1
  const outCell = cells[out]
  const outward =
    outCell === undefined ? undefined : fineStretch(europe, from, cellCentre(world, outCell))
  if (outward) {
    head = outward
    first = out + 1
  }

  let tail: GeoPoint[] = [to]
  let last = cells.length - 1
  const back = isOnGrid(europe, to) ? handover(europe, world, cells.toReversed()) : -1
  const inCell = cells[cells.length - 1 - back]
  const inward =
    back < 0 || inCell === undefined
      ? undefined
      : fineStretch(europe, cellCentre(world, inCell), to)
  if (inward && cells.length - 1 - back >= first) {
    tail = inward
    last = cells.length - 2 - back
  }

  const middle =
    first <= last
      ? straighten(world, cells.slice(first, last + 1)).map((c) => cellCentre(world, c))
      : []
  const points = continuous([...head, ...middle, ...tail])
  return { points, distance: pathLength(points) }
}
