/**
 * Builds the grids of open water ships find their way on:
 *
 * - src/data/seaGrid.ts: Europe and the Mediterranean in fine 0.1° cells,
 *   from the drawn coastline (src/data/coastline.ts), so a ship never sails
 *   over land the player can see there.
 * - src/data/worldSeaGrid.ts: every ocean in coarse cells, from Natural
 *   Earth's land, for voyages beyond Europe. Light enough for a phone.
 *
 * Narrow straits a grid closes are carved open by hand in src/data/seaChannels.ts.
 *
 *   node scripts/build-sea-grid.ts <ne_50m_land.geojson> [--europe]
 *
 * The fine grid is rewritten only with --europe: game balance and the seeded
 * tests are tuned to the one in the repository.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { LAND_PATH } from '../src/data/coastline.ts'
import type { GeoPoint } from '../src/data/map.ts'
import { SEA_CHANNELS, WORLD_CHANNELS } from '../src/data/seaChannels.ts'
import { project, unproject } from '../src/ui/map/projection.ts'

/** The waters ships can sail for now: Europe and the Mediterranean. */
const SAILING_BOUNDS = { west: -32, east: 48, south: 24, north: 66 }

/** Degrees per cell: about 6 nautical miles north to south. */
const CELL_DEGREES = 0.1

/** An open-ocean cell west of Iberia; water not connected to it is a lake. */
const OCEAN: GeoPoint = { lat: 40, lon: -15 }

const cols = Math.round((SAILING_BOUNDS.east - SAILING_BOUNDS.west) / CELL_DEGREES)
const rows = Math.round((SAILING_BOUNDS.north - SAILING_BOUNDS.south) / CELL_DEGREES)

type Point = { x: number; y: number }

const rings: Point[][] = LAND_PATH.split('Z')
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
  lat: SAILING_BOUNDS.south + (row + 0.5) * CELL_DEGREES,
  lon: SAILING_BOUNDS.west + (col + 0.5) * CELL_DEGREES,
})

/** 1 is water, 0 is land; row 0 is the southern edge. */
const water = new Uint8Array(cols * rows).fill(1)

const cellOf = ({ lat, lon }: GeoPoint): [number, number] => [
  Math.floor((lon - SAILING_BOUNDS.west) / CELL_DEGREES),
  Math.floor((lat - SAILING_BOUNDS.south) / CELL_DEGREES),
]

const toGeo = (point: Point): GeoPoint => unproject(point)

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
  west: ${SAILING_BOUNDS.west},
  south: ${SAILING_BOUNDS.south},
  cellDegrees: ${CELL_DEGREES},
  cols: ${cols},
  rows: ${rows},
  runs: '${runs.map((n) => n.toString(36)).join(',')}',
} as const
`

if (process.argv.includes('--europe'))
  writeFileSync(new URL('../src/data/seaGrid.ts', import.meta.url), output)
const seaCells = reached.reduce((sum, cell) => sum + cell, 0)
console.log(
  `${cols}×${rows} cells, ${seaCells} at sea, ${runs.length} runs, ${output.length} bytes`,
)

// ---- The world's oceans, coarse ----

const landPath = process.argv[2]
if (!landPath) throw new Error('Usage: node scripts/build-sea-grid.ts <ne_50m_land.geojson>')

/** The whole map but the polar seas. */
const WORLD_BOUNDS = { west: -180, east: 180, south: -58, north: 72 }

/** Degrees per world cell: about 15 nautical miles. */
const WORLD_CELL = 0.25

type Ring = readonly (readonly [number, number])[]
type Geometry =
  | { type: 'Polygon'; coordinates: Ring[] }
  | { type: 'MultiPolygon'; coordinates: Ring[][] }

const { features } = JSON.parse(readFileSync(landPath, 'utf8')) as {
  features: { geometry: Geometry }[]
}
/** Every ring of the land, holes (the Caspian) included: crossings flip land and water. */
const landRings: Ring[] = features.flatMap(({ geometry }) =>
  geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat(),
)

const wCols = Math.round((WORLD_BOUNDS.east - WORLD_BOUNDS.west) / WORLD_CELL)
const wRows = Math.round((WORLD_BOUNDS.north - WORLD_BOUNDS.south) / WORLD_CELL)
const wWater = new Uint8Array(wCols * wRows).fill(1)

const wCellOf = ({ lat, lon }: GeoPoint): number | undefined => {
  const col = Math.floor((lon - WORLD_BOUNDS.west) / WORLD_CELL)
  const row = Math.floor((lat - WORLD_BOUNDS.south) / WORLD_CELL)
  if (col < 0 || row < 0 || col >= wCols || row >= wRows) return undefined
  return row * wCols + col
}

for (let row = 0; row < wRows; row++) {
  const lat = WORLD_BOUNDS.south + (row + 0.5) * WORLD_CELL
  const crossings: number[] = []
  for (const ring of landRings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax = 0, ay = 0] = ring[i] ?? []
      const [bx = 0, by = 0] = ring[j] ?? []
      if (ay > lat === by > lat) continue
      crossings.push(ax + ((lat - ay) * (bx - ax)) / (by - ay))
    }
  }
  crossings.sort((a, b) => a - b)
  let k = 0
  for (let col = 0; col < wCols; col++) {
    const lon = WORLD_BOUNDS.west + (col + 0.5) * WORLD_CELL
    while (k < crossings.length && (crossings[k] ?? 0) < lon) k++
    if (k % 2 === 1) wWater[row * wCols + col] = 0
  }
}

// Cells the coast passes through are land too, so legs between cell centres keep off the capes.
for (const ring of landRings) {
  ring.forEach(([bx = 0, by = 0], i) => {
    const [ax = 0, ay = 0] = ring[i - 1] ?? ring.at(-1) ?? [bx, by]
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (WORLD_CELL / 4)))
    for (let s = 0; s <= steps; s++) {
      const cell = wCellOf({ lat: ay + ((by - ay) * s) / steps, lon: ax + ((bx - ax) * s) / steps })
      if (cell !== undefined) wWater[cell] = 0
    }
  })
}

for (const line of [...Object.values(SEA_CHANNELS), ...Object.values(WORLD_CHANNELS)]) {
  line.slice(1).forEach((b, i) => {
    const a = line[i] ?? b
    const steps = Math.ceil(Math.hypot(b.lat - a.lat, b.lon - a.lon) / (WORLD_CELL / 4))
    for (let s = 0; s <= steps; s++) {
      const cell = wCellOf({
        lat: a.lat + ((b.lat - a.lat) * s) / steps,
        lon: a.lon + ((b.lon - a.lon) * s) / steps,
      })
      if (cell !== undefined) wWater[cell] = 1
    }
  })
}

const wReached = new Uint8Array(wCols * wRows)
const wStart = wCellOf(OCEAN) ?? 0
const wQueue = [wStart]
wReached[wStart] = 1
while (wQueue.length > 0) {
  const cell = wQueue.pop() ?? 0
  const col = cell % wCols
  const row = (cell - col) / wCols
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc
      const r = row + dr
      if (c < 0 || r < 0 || c >= wCols || r >= wRows) continue
      const next = r * wCols + c
      if (!wWater[next] || wReached[next]) continue
      wReached[next] = 1
      wQueue.push(next)
    }
  }
}

const wRuns: number[] = []
let wCurrent = 1
let wLength = 0
for (const cell of wReached) {
  if (cell === wCurrent) {
    wLength++
    continue
  }
  wRuns.push(wLength)
  wCurrent = cell
  wLength = 1
}
wRuns.push(wLength)

const worldOutput = `// Generated by scripts/build-sea-grid.ts from Natural Earth 1:50m land. Do not edit.

/**
 * The open water of every ocean on a grid of ${WORLD_CELL}° cells, run-length
 * encoded like SEA_GRID: alternating counts of water and land cells (base 36),
 * row by row from the south-west corner.
 */
export const WORLD_SEA_GRID = {
  west: ${WORLD_BOUNDS.west},
  south: ${WORLD_BOUNDS.south},
  cellDegrees: ${WORLD_CELL},
  cols: ${wCols},
  rows: ${wRows},
  runs: '${wRuns.map((n) => n.toString(36)).join(',')}',
} as const
`
writeFileSync(new URL('../src/data/worldSeaGrid.ts', import.meta.url), worldOutput)
console.log(
  `world: ${wCols}×${wRows} cells, ${wReached.reduce((sum, c) => sum + c, 0)} at sea, ${worldOutput.length} bytes`,
)
