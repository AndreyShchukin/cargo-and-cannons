/**
 * Builds src/data/seaGrid.ts: which cells of the map are open water, so
 * ships can find their way anywhere at sea.
 *
 * The land comes from the drawn coastline (src/data/coastline.ts), so a ship
 * never sails over land the player can see. Narrow straits that the
 * simplified coastline closes are carved open by hand in src/data/seaChannels.ts.
 *
 *   node scripts/build-sea-grid.ts
 */
import { writeFileSync } from 'node:fs'
import { COASTLINE_PATH } from '../src/data/coastline.ts'
import type { GeoPoint } from '../src/data/map.ts'
import { SEA_CHANNELS } from '../src/data/seaChannels.ts'
import { MAP_BOUNDS, project } from '../src/ui/map/projection.ts'

/** Degrees per cell: about 6 nautical miles north to south. */
const CELL_DEGREES = 0.1

/** An open-ocean cell west of Iberia; water not connected to it is a lake. */
const OCEAN: GeoPoint = { lat: 40, lon: -15 }

const cols = Math.round((MAP_BOUNDS.east - MAP_BOUNDS.west) / CELL_DEGREES)
const rows = Math.round((MAP_BOUNDS.north - MAP_BOUNDS.south) / CELL_DEGREES)

type Point = { x: number; y: number }

const rings: Point[][] = COASTLINE_PATH.split('Z')
  .filter((part) => part.trim())
  .map((part) =>
    part
      .replace('M', '')
      .split('L')
      .map((pair) => {
        const [x = 0, y = 0] = pair.trim().split(' ').map(Number)
        return { x, y }
      }),
  )

const centre = (col: number, row: number): GeoPoint => ({
  lat: MAP_BOUNDS.south + (row + 0.5) * CELL_DEGREES,
  lon: MAP_BOUNDS.west + (col + 0.5) * CELL_DEGREES,
})

/** 1 is water, 0 is land; row 0 is the southern edge. */
const water = new Uint8Array(cols * rows).fill(1)

const cellOf = ({ lat, lon }: GeoPoint): [number, number] => [
  Math.floor((lon - MAP_BOUNDS.west) / CELL_DEGREES),
  Math.floor((lat - MAP_BOUNDS.south) / CELL_DEGREES),
]

/** Map units back to degrees (the projection is linear). */
const origin = project({ lat: MAP_BOUNDS.north, lon: MAP_BOUNDS.west })
const unitPerLon = project({ lat: MAP_BOUNDS.north, lon: MAP_BOUNDS.west + 1 }).x - origin.x
const unitPerLat = project({ lat: MAP_BOUNDS.north - 1, lon: MAP_BOUNDS.west }).y - origin.y
const toGeo = ({ x, y }: Point): GeoPoint => ({
  lat: MAP_BOUNDS.north - (y - origin.y) / unitPerLat,
  lon: MAP_BOUNDS.west + (x - origin.x) / unitPerLon,
})

const markLand = (point: GeoPoint) => {
  const [col, row] = cellOf(point)
  if (col < 0 || row < 0 || col >= cols || row >= rows) return
  water[row * cols + col] = 0
}

// Scanline fill: for each row, where the row's centre line crosses the coast.
for (let row = 0; row < rows; row++) {
  const { y } = project(centre(0, row))
  const crossings: number[] = []
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]
      const b = ring[j]
      if (!a || !b || a.y > y === b.y > y) continue
      crossings.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
    }
  }
  crossings.sort((a, b) => a - b)
  for (let col = 0; col < cols; col++) {
    const { x } = project(centre(col, row))
    const before = crossings.filter((c) => c < x).length
    if (before % 2 === 1) water[row * cols + col] = 0
  }
}

// A cell the coast passes through counts as land, so a ship sailing from
// cell centre to cell centre never clips a cape.
for (const ring of rings) {
  ring.forEach((pb, i) => {
    const a = toGeo(ring[i - 1] ?? ring.at(-1) ?? pb)
    const b = toGeo(pb)
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(b.lat - a.lat, b.lon - a.lon) / (CELL_DEGREES / 6)),
    )
    for (let s = 0; s <= steps; s++) {
      markLand({
        lat: a.lat + ((b.lat - a.lat) * s) / steps,
        lon: a.lon + ((b.lon - a.lon) * s) / steps,
      })
    }
  })
}

for (const line of Object.values(SEA_CHANNELS)) {
  line.slice(1).forEach((b, i) => {
    const a = line[i] ?? b
    const steps = Math.ceil(Math.hypot(b.lat - a.lat, b.lon - a.lon) / (CELL_DEGREES / 4))
    for (let s = 0; s <= steps; s++) {
      const [col, row] = cellOf({
        lat: a.lat + ((b.lat - a.lat) * s) / steps,
        lon: a.lon + ((b.lon - a.lon) * s) / steps,
      })
      water[row * cols + col] = 1
    }
  })
}

// Keep only water reachable from the ocean (8-way, as ships move).
const reached = new Uint8Array(cols * rows)
const [oceanCol, oceanRow] = cellOf(OCEAN)
const queue = [oceanRow * cols + oceanCol]
reached[oceanRow * cols + oceanCol] = 1
while (queue.length > 0) {
  const cell = queue.pop() ?? 0
  const col = cell % cols
  const row = (cell - col) / cols
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc
      const r = row + dr
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue
      const next = r * cols + c
      if (!water[next] || reached[next]) continue
      reached[next] = 1
      queue.push(next)
    }
  }
}

/** Run lengths, alternating water and land, starting with water; base 36. */
const runs: number[] = []
let current = 1
let length = 0
for (const cell of reached) {
  if (cell === current) {
    length++
    continue
  }
  runs.push(length)
  current = cell
  length = 1
}
runs.push(length)

const output = `// Generated by scripts/build-sea-grid.ts from src/data/coastline.ts. Do not edit.

/**
 * Open water on a grid of ${CELL_DEGREES}° cells over the map area, run-length
 * encoded: alternating counts of water and land cells (base 36), row by row
 * from the south-west corner.
 */
export const SEA_GRID = {
  west: ${MAP_BOUNDS.west},
  south: ${MAP_BOUNDS.south},
  cellDegrees: ${CELL_DEGREES},
  cols: ${cols},
  rows: ${rows},
  runs: '${runs.map((n) => n.toString(36)).join(',')}',
} as const
`

writeFileSync(new URL('../src/data/seaGrid.ts', import.meta.url), output)
const seaCells = reached.reduce((sum, cell) => sum + cell, 0)
console.log(
  `${cols}×${rows} cells, ${seaCells} at sea, ${runs.length} runs, ${output.length} bytes`,
)
