import { OPEN_OCEAN_MILES } from '../data/events.ts'
import type { GeoPoint } from '../data/map.ts'
import type { SeaPath } from './navigation.ts'
import { cellAt, isOnGrid, seaGrid, worldSeaGrid, type SeaGrid } from './seaGrid.ts'
import { fixAlong } from './voyage.ts'

/** Nautical miles in one degree of latitude. */
const MILES_PER_DEGREE = 60

/**
 * Miles from every cell of the sea grid to the nearest land, by a two-pass
 * chamfer sweep: exact enough to tell the open ocean from coastal waters.
 */
const measureMilesToLand = (grid: SeaGrid): Float32Array => {
  const { cols, rows, water, south, cellDegrees } = grid
  const miles = new Float32Array(cols * rows)
  for (let cell = 0; cell < miles.length; cell++) miles[cell] = water[cell] ? Infinity : 0
  const north = cellDegrees * MILES_PER_DEGREE
  const eastAt = (row: number) =>
    north * Math.cos(((south + (row + 0.5) * cellDegrees) * Math.PI) / 180)
  const relax = (cell: number, from: number, step: number) => {
    const through = (miles[from] ?? Infinity) + step
    if (through < (miles[cell] ?? Infinity)) miles[cell] = through
  }
  for (let row = 0; row < rows; row++) {
    const east = eastAt(row)
    const diagonal = Math.hypot(east, north)
    for (let col = 0; col < cols; col++) {
      const cell = row * cols + col
      if (col > 0) relax(cell, cell - 1, east)
      if (row > 0) {
        relax(cell, cell - cols, north)
        if (col > 0) relax(cell, cell - cols - 1, diagonal)
        if (col < cols - 1) relax(cell, cell - cols + 1, diagonal)
      }
    }
  }
  for (let row = rows - 1; row >= 0; row--) {
    const east = eastAt(row)
    const diagonal = Math.hypot(east, north)
    for (let col = cols - 1; col >= 0; col--) {
      const cell = row * cols + col
      if (col < cols - 1) relax(cell, cell + 1, east)
      if (row < rows - 1) {
        relax(cell, cell + cols, north)
        if (col < cols - 1) relax(cell, cell + cols + 1, diagonal)
        if (col > 0) relax(cell, cell + cols - 1, diagonal)
      }
    }
  }
  return miles
}

const fields = new WeakMap<SeaGrid, Float32Array>()

const milesField = (grid: SeaGrid): Float32Array => {
  const known = fields.get(grid)
  if (known) return known
  const measured = measureMilesToLand(grid)
  fields.set(grid, measured)
  return measured
}

/**
 * Miles from a point at sea to the nearest land; 0 on land or off the map.
 * Europe's fine grid answers there, the coarse world grid everywhere else.
 */
export const milesToLand = (point: GeoPoint): number => {
  const grid = isOnGrid(seaGrid(), point) ? seaGrid() : worldSeaGrid()
  const cell = cellAt(grid, point)
  return cell === undefined ? 0 : (milesField(grid)[cell] ?? 0)
}

/** Out of sight of any coast, where only ocean-going ships are at home. */
export const isOpenOcean = (point: GeoPoint): boolean => milesToLand(point) >= OPEN_OCEAN_MILES

/** Spacing of the points a path is checked at, in miles. */
const SAMPLE_MILES = 10

/** Miles of a path that run across the open ocean. */
export const openOceanMiles = (path: SeaPath): number => {
  let miles = 0
  for (let along = SAMPLE_MILES / 2; along < path.distance; along += SAMPLE_MILES) {
    if (isOpenOcean(fixAlong(path, along).at))
      miles += Math.min(SAMPLE_MILES, path.distance - along + SAMPLE_MILES / 2)
  }
  return miles
}
