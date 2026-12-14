/**
 * Builds src/data/coastline.ts, in map units:
 * - LAND_PATH: land outlines around the sailing waters (Europe and the
 *   Mediterranean), simplified, as one filled SVG path. States are clipped
 *   to it and the sea grid is built from it.
 * - COAST_CELLS: the coast of the whole world as ink lines, cut into square
 *   cells, so the map draws only the cells on screen.
 *
 * Source: Natural Earth 1:50m land (public domain), https://www.naturalearthdata.com
 *   curl -o /tmp/land.json https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson
 *   node scripts/build-coastline.ts /tmp/land.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { project, type MapPoint } from '../src/ui/map/projection.ts'

/** The waters ships sail for now, as in scripts/build-sea-grid.ts. */
const SAILING_BOUNDS = { west: -32, east: 48, south: 24, north: 66 }

type Ring = [number, number][]
type Geometry =
  | { type: 'Polygon'; coordinates: Ring[] }
  | { type: 'MultiPolygon'; coordinates: Ring[][] }

/** Map units; smaller keeps more detail but makes the file bigger. */
const TOLERANCE = 0.6
/** Drop islands smaller than this many square map units. */
const MIN_AREA = 2

const inputPath = process.argv[2]
if (!inputPath) throw new Error('Usage: node scripts/build-coastline.ts <ne_50m_land.geojson>')

const { features } = JSON.parse(readFileSync(inputPath, 'utf8')) as {
  features: { geometry: Geometry }[]
}

const outerRings = features.flatMap(({ geometry }) =>
  geometry.type === 'Polygon'
    ? geometry.coordinates.slice(0, 1)
    : geometry.coordinates.flatMap((polygon) => polygon.slice(0, 1)),
)

/** Inland seas cut out of the land, the Caspian above all: inked, but kept out of the sailing waters. */
const innerRings = features.flatMap(({ geometry }) =>
  geometry.type === 'Polygon'
    ? geometry.coordinates.slice(1)
    : geometry.coordinates.flatMap((polygon) => polygon.slice(1)),
)

type Edge = {
  inside: (p: [number, number]) => boolean
  cut: (a: [number, number], b: [number, number]) => [number, number]
}

const lerpAtLon = (a: [number, number], b: [number, number], lon: number): [number, number] => [
  lon,
  a[1] + ((b[1] - a[1]) * (lon - a[0])) / (b[0] - a[0]),
]
const lerpAtLat = (a: [number, number], b: [number, number], lat: number): [number, number] => [
  a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]),
  lat,
]

const MARGIN = 0.5
const edges: Edge[] = [
  {
    inside: (p) => p[0] >= SAILING_BOUNDS.west - MARGIN,
    cut: (a, b) => lerpAtLon(a, b, SAILING_BOUNDS.west - MARGIN),
  },
  {
    inside: (p) => p[0] <= SAILING_BOUNDS.east + MARGIN,
    cut: (a, b) => lerpAtLon(a, b, SAILING_BOUNDS.east + MARGIN),
  },
  {
    inside: (p) => p[1] >= SAILING_BOUNDS.south - MARGIN,
    cut: (a, b) => lerpAtLat(a, b, SAILING_BOUNDS.south - MARGIN),
  },
  {
    inside: (p) => p[1] <= SAILING_BOUNDS.north + MARGIN,
    cut: (a, b) => lerpAtLat(a, b, SAILING_BOUNDS.north + MARGIN),
  },
]

/** Sutherland–Hodgman clipping against the (slightly padded) map rectangle. */
const clip = (ring: Ring): Ring =>
  edges.reduce<Ring>((points, { inside, cut }) => {
    const out: Ring = []
    points.forEach((current, i) => {
      const previous = points[(i + points.length - 1) % points.length] ?? current
      if (inside(current)) {
        if (!inside(previous)) out.push(cut(previous, current))
        out.push(current)
      } else if (inside(previous)) {
        out.push(cut(previous, current))
      }
    })
    return out
  }, ring)

const distanceToSegment = (p: MapPoint, a: MapPoint, b: MapPoint): number => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Douglas–Peucker line simplification. */
const simplify = (points: MapPoint[], tolerance = TOLERANCE): MapPoint[] => {
  if (points.length < 3) return points
  const first = points[0]!
  const last = points.at(-1)!
  let worst = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i]!, first, last)
    if (d > worst) [worst, index] = [d, i]
  }
  if (worst <= tolerance) return [first, last]
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ]
}

const area = (points: MapPoint[]): number =>
  Math.abs(
    points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length]!
      return sum + p.x * q.y - q.x * p.y
    }, 0),
  ) / 2

const round = (value: number): string => String(Math.round(value * 10) / 10)

const simplified = (ring: Ring, tolerance = TOLERANCE): MapPoint[] =>
  simplify(
    ring.map(([lon, lat]) => project({ lat, lon })),
    tolerance,
  )

/** The world's coast is drawn a little coarser than the sailing waters', to keep the file small. */
const WORLD_TOLERANCE = 0.9

const paths = outerRings
  .map(clip)
  .filter((ring) => ring.length >= 3)
  .map((ring) => simplified(ring))
  .filter((points) => points.length >= 3 && area(points) >= MIN_AREA)
  .map((points) => `M${points.map((p) => `${round(p.x)} ${round(p.y)}`).join('L')}Z`)

/** Side of a coast cell in map units. */
const CELL = 256

/** Ink lines of each cell, keyed "col-row". */
const cells = new Map<string, string[]>()
const keyOf = (a: MapPoint, b: MapPoint): string =>
  `${Math.floor((a.x + b.x) / 2 / CELL)}-${Math.floor((a.y + b.y) / 2 / CELL)}`

for (const ring of [...outerRings, ...innerRings]) {
  const points = simplified(ring, WORLD_TOLERANCE)
  if (points.length < 3 || area(points) < MIN_AREA) continue
  const closed = [...points, points[0]!]
  let run: MapPoint[] = []
  let runKey = ''
  const flush = () => {
    if (run.length < 2) return
    const lines = cells.get(runKey) ?? []
    lines.push(`M${run.map((p) => `${round(p.x)} ${round(p.y)}`).join('L')}`)
    cells.set(runKey, lines)
  }
  closed.slice(1).forEach((b, i) => {
    const a = closed[i]!
    const key = keyOf(a, b)
    if (key !== runKey) {
      flush()
      run = [a]
      runKey = key
    }
    run.push(b)
  })
  flush()
}

const cellEntries = [...cells.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([key, lines]) => {
    const [col, row] = key.split('-').map(Number)
    return `  { col: ${col}, row: ${row}, d: '${lines.join('')}' },`
  })

const output = `// Generated by scripts/build-coastline.ts from Natural Earth 1:50m land (public domain). Do not edit.

/** Land outlines around the sailing waters in map units (see src/ui/map/projection.ts), one SVG path. */
export const LAND_PATH =
  '${paths.join('')}'

/** Side of a coast cell, in map units. */
export const COAST_CELL = ${CELL}

/** The coast of the whole world as ink lines, one SVG path per cell. */
export const COAST_CELLS: readonly { col: number; row: number; d: string }[] = [
${cellEntries.join('\n')}
]
`
writeFileSync(new URL('../src/data/coastline.ts', import.meta.url), output)
console.log(`${paths.length} land shapes, ${cells.size} coast cells, ${output.length} bytes`)
