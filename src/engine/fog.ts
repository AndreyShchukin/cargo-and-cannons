import type { GeoPoint } from '../data/map.ts'
import { distanceBetween, onChart, wrapLongitude } from './travel.ts'

/**
 * The fog of the map: a coarse grid over the map area, one bit per cell,
 * set once the player has seen it. Stored in the save as base64, so it stays
 * small (under 2.5 KB) and plain JSON.
 */
export const FOG_GRID = {
  west: -32,
  south: 24,
  cellDegrees: 0.5,
  cols: 160,
  rows: 84,
} as const

/** Base64 of the fog bits, row by row from the south-west corner. */
export type FogMask = string

const CELL_COUNT = FOG_GRID.cols * FOG_GRID.rows
const BYTE_COUNT = Math.ceil(CELL_COUNT / 8)

const toBytes = (mask: FogMask): Uint8Array => {
  const bytes = new Uint8Array(BYTE_COUNT)
  const text = atob(mask)
  for (let i = 0; i < Math.min(text.length, BYTE_COUNT); i++) bytes[i] = text.charCodeAt(i)
  return bytes
}

const fromBytes = (bytes: Uint8Array): FogMask => {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

/** Nothing seen yet. */
export const createFog = (): FogMask => fromBytes(new Uint8Array(BYTE_COUNT))

/** One entry per cell, 1 where the player has seen it. */
export const exploredCells = (mask: FogMask): Uint8Array => {
  const bytes = toBytes(mask)
  const cells = new Uint8Array(CELL_COUNT)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    cells[cell] = ((bytes[cell >> 3] ?? 0) >> (cell & 7)) & 1
  }
  return cells
}

export const fogCellCentre = (cell: number): GeoPoint => {
  const col = cell % FOG_GRID.cols
  const row = (cell - col) / FOG_GRID.cols
  return {
    lat: FOG_GRID.south + (row + 0.5) * FOG_GRID.cellDegrees,
    lon: FOG_GRID.west + (col + 0.5) * FOG_GRID.cellDegrees,
  }
}

const fogCellAt = ({ lat, lon }: GeoPoint): number | undefined => {
  const col = Math.floor((lon - FOG_GRID.west) / FOG_GRID.cellDegrees)
  const row = Math.floor((lat - FOG_GRID.south) / FOG_GRID.cellDegrees)
  if (col < 0 || row < 0 || col >= FOG_GRID.cols || row >= FOG_GRID.rows) return undefined
  return row * FOG_GRID.cols + col
}

export const isExplored = (mask: FogMask, point: GeoPoint): boolean => {
  const cell = fogCellAt(point)
  if (cell === undefined) return false
  return ((toBytes(mask)[cell >> 3] ?? 0) >> (cell & 7)) & 1 ? true : false
}

/** Marks every cell whose centre lies within `radius` nautical miles of a point. */
const markAround = (bytes: Uint8Array, point: GeoPoint, radius: number): void => {
  const latReach = radius / 60 + FOG_GRID.cellDegrees
  const lonReach = latReach / Math.max(0.2, Math.cos((point.lat * Math.PI) / 180))
  const [southWest, northEast] = [
    { lat: point.lat - latReach, lon: point.lon - lonReach },
    { lat: point.lat + latReach, lon: point.lon + lonReach },
  ]
  const clampCol = (lon: number) =>
    Math.min(
      FOG_GRID.cols - 1,
      Math.max(0, Math.floor((lon - FOG_GRID.west) / FOG_GRID.cellDegrees)),
    )
  const clampRow = (lat: number) =>
    Math.min(
      FOG_GRID.rows - 1,
      Math.max(0, Math.floor((lat - FOG_GRID.south) / FOG_GRID.cellDegrees)),
    )
  for (let row = clampRow(southWest.lat); row <= clampRow(northEast.lat); row++) {
    for (let col = clampCol(southWest.lon); col <= clampCol(northEast.lon); col++) {
      const cell = row * FOG_GRID.cols + col
      if (distanceBetween(point, fogCellCentre(cell)) > radius) continue
      bytes[cell >> 3] = (bytes[cell >> 3] ?? 0) | (1 << (cell & 7))
    }
  }
}

/** Reveals the sea and coast within `radius` nautical miles of a point. */
export const revealAround = (mask: FogMask, point: GeoPoint, radius: number): FogMask =>
  revealAlong(mask, [point], radius)

/** How often along a stretch of sea the lookout takes a look, in nautical miles. */
const SIGHT_STEP = 15

/** Reveals everything within `radius` of a line sailed through the given points. */
export const revealAlong = (
  mask: FogMask,
  points: readonly GeoPoint[],
  radius: number,
): FogMask => {
  const first = points[0]
  if (!first) return mask
  const bytes = toBytes(mask)
  markAround(bytes, first, radius)
  points.slice(1).forEach((b, i) => {
    const a = points[i] ?? b
    const steps = Math.max(1, Math.ceil(distanceBetween(a, b) / SIGHT_STEP))
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      markAround(
        bytes,
        onChart({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + wrapLongitude(b.lon - a.lon) * t }),
        radius,
      )
    }
  })
  return fromBytes(bytes)
}

/** Like `isExplored`, over cells already decoded by `exploredCells`: cheap enough for every frame. */
export const isExploredCell = (cells: Uint8Array, point: GeoPoint): boolean => {
  const cell = fogCellAt(point)
  return cell !== undefined && cells[cell] === 1
}
