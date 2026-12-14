/**
 * Builds src/data/stateShapes.ts: each state's land, ready to draw.
 *
 * The outlines in src/data/states.ts are rough on purpose and run out to
 * sea. Here each one is cut to the land (Natural Earth 1:50m) and to what
 * the states before it in STATE_IDS have not already taken, so neighbours
 * never overlap. Doing it once here, not with clip paths in the browser,
 * keeps the map light on a phone. Edges that are not coast are land
 * borders: they get the dashed line and the coloured band inside.
 *
 *   curl -o /tmp/land.json https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson
 *   node scripts/build-states.ts /tmp/land.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import polygonClipping, { type MultiPolygon, type Polygon, type Ring } from 'polygon-clipping'
import type { GeoPoint } from '../src/data/map.ts'
import { STATE_IDS, STATES, type StateId } from '../src/data/states.ts'
import { project, type MapPoint } from '../src/ui/map/projection.ts'

/** Map units; outlines are simplified this much. */
const TOLERANCE = 1.1
/** Pieces of land smaller than this many square map units are dropped. */
const MIN_AREA = 1.5
/** Border lines shorter than this many map units are dropped. */
const MIN_BORDER = 1.5

type Geometry =
  | { type: 'Polygon'; coordinates: Ring[] }
  | { type: 'MultiPolygon'; coordinates: Ring[][] }

const inputPath = process.argv[2]
if (!inputPath) throw new Error('Usage: node scripts/build-states.ts <ne_50m_land.geojson>')

const { features } = JSON.parse(readFileSync(inputPath, 'utf8')) as {
  features: { geometry: Geometry }[]
}

const landPolygons: Polygon[] = features.flatMap(({ geometry }) =>
  geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates,
)

type Box = { west: number; south: number; east: number; north: number }

const boxOf = (rings: readonly Ring[]): Box => {
  const points = rings.flat()
  return {
    west: Math.min(...points.map(([lon]) => lon)),
    east: Math.max(...points.map(([lon]) => lon)),
    south: Math.min(...points.map(([, lat]) => lat)),
    north: Math.max(...points.map(([, lat]) => lat)),
  }
}

const touches = (a: Box, b: Box): boolean =>
  a.west <= b.east && b.west <= a.east && a.south <= b.north && b.south <= a.north

const landBoxes = landPolygons.map((polygon) => boxOf(polygon))

/** Every coast edge, as a key either way round, to tell coast from border. */
const pointKey = ([lon, lat]: readonly number[]): string =>
  `${(lon ?? 0).toFixed(5)},${(lat ?? 0).toFixed(5)}`
const coastEdges = new Set<string>()
for (const polygon of landPolygons) {
  for (const ring of polygon) {
    ring.forEach((point, i) => {
      const next = ring[(i + 1) % ring.length]
      if (!next) return
      coastEdges.add(`${pointKey(point)}>${pointKey(next)}`)
      coastEdges.add(`${pointKey(next)}>${pointKey(point)}`)
    })
  }
}

/** Degrees between the extra points laid along a long straight border. */
const WOBBLE_STEP = 0.4

/**
 * A long straight stretch of hand-drawn border, bent a little as rivers and
 * ridges would bend it, so states do not look cut with a ruler. The ends
 * stay put and the bend depends only on where the points lie, so two
 * neighbours drawing the same stretch get the same line.
 */
const wobble = (a: GeoPoint, b: GeoPoint): [number, number][] => {
  const span = Math.hypot(b.lat - a.lat, b.lon - a.lon)
  const amplitude = Math.min(0.45, Math.max(0, span - 1.5) * 0.06)
  const steps = amplitude > 0 ? Math.ceil(span / WOBBLE_STEP) : 1
  return Array.from({ length: steps }, (_, i) => {
    const t = i / steps
    const lat = a.lat + (b.lat - a.lat) * t
    const lon = a.lon + (b.lon - a.lon) * t
    const bend = amplitude * Math.sin(Math.PI * t)
    return [
      lon + bend * (Math.sin(lat * 1.7 + lon * 0.9) + 0.5 * Math.sin(lat * 3.1 - lon * 2.3)),
      lat + bend * (Math.sin(lon * 1.3 - lat * 0.7) + 0.5 * Math.sin(lon * 2.9 + lat * 1.9)),
    ]
  })
}

const toRing = (outline: readonly GeoPoint[]): Ring => {
  const ring: Ring = outline.flatMap((point, i) =>
    wobble(point, outline[(i + 1) % outline.length]!),
  )
  const first = ring[0]
  if (first) ring.push([first[0], first[1]])
  return ring
}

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
const simplify = (points: MapPoint[]): MapPoint[] => {
  if (points.length < 3) return points
  const first = points[0]!
  const last = points.at(-1)!
  let worst = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i]!, first, last)
    if (d > worst) [worst, index] = [d, i]
  }
  if (worst <= TOLERANCE) return [first, last]
  return [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))]
}

const area = (points: MapPoint[]): number =>
  Math.abs(
    points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length]!
      return sum + p.x * q.y - q.x * p.y
    }, 0),
  ) / 2

const length = (points: MapPoint[]): number =>
  points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y), 0)

const round = (value: number): string => String(Math.round(value * 10) / 10)

const pathOf = (points: MapPoint[], close: boolean): string =>
  `M${points.map((p) => `${round(p.x)} ${round(p.y)}`).join('L')}${close ? 'Z' : ''}`

const projectRing = (ring: Ring): MapPoint[] => ring.map(([lon, lat]) => project({ lat, lon }))

/** The edges of a shape that are not coast, chained into lines. */
const borderLines = (shape: MultiPolygon): MapPoint[][] =>
  shape.flatMap((polygon) =>
    polygon.flatMap((ring) => {
      const lines: Ring[] = []
      let current: Ring = []
      for (let i = 0; i < ring.length - 1; i++) {
        const a = ring[i]!
        const b = ring[i + 1]!
        if (coastEdges.has(`${pointKey(a)}>${pointKey(b)}`)) {
          if (current.length > 1) lines.push(current)
          current = []
          continue
        }
        if (current.length === 0) current.push(a)
        current.push(b)
      }
      if (current.length > 1) lines.push(current)
      // a ring that is border all round starts and ends mid-line: join the two ends
      const first = lines[0]
      const last = lines.at(-1)
      if (lines.length > 1 && first && last && pointKey(last.at(-1)!) === pointKey(first[0]!)) {
        lines[0] = [...last, ...first.slice(1)]
        lines.pop()
      }
      return lines.map(projectRing)
    }),
  )

type Built = { stateId: StateId; fill: string; band: string; box: [number, number, number, number] }

let claimed: MultiPolygon = []
const built: Built[] = []
const borderPaths: string[] = []
const seenBorders = new Set<string>()

for (const stateId of STATE_IDS) {
  const rings = STATES[stateId].territories.map(toRing)
  const outline = rings.map((ring): Polygon => [ring])
  const box = boxOf(rings)
  const land = landPolygons.filter((_, i) => touches(box, landBoxes[i]!))
  const onLand = land.length === 0 ? [] : polygonClipping.intersection(outline, land)
  const shape = claimed.length === 0 ? onLand : polygonClipping.difference(onLand, claimed)
  if (onLand.length > 0) claimed = polygonClipping.union(claimed, onLand)

  const fillRings = shape
    .flatMap((polygon) => polygon)
    .map((ring) => simplify(projectRing(ring)))
    .filter((points) => points.length >= 3 && area(points) >= MIN_AREA)
  const lines = borderLines(shape)
    .map(simplify)
    .filter((points) => length(points) >= MIN_BORDER)
  const projected = fillRings.flat()
  if (projected.length === 0) {
    console.warn(`${stateId}: no land`)
    continue
  }
  built.push({
    stateId,
    fill: fillRings.map((points) => pathOf(points, true)).join(''),
    band: lines.map((points) => pathOf(points, false)).join(''),
    box: [
      Math.floor(Math.min(...projected.map((p) => p.x))),
      Math.floor(Math.min(...projected.map((p) => p.y))),
      Math.ceil(Math.max(...projected.map((p) => p.x))),
      Math.ceil(Math.max(...projected.map((p) => p.y))),
    ],
  })
  // each border is shared by two states: draw its dashed line once
  for (const points of lines) {
    const key = [points[0], points.at(-1)]
      .map((p) => `${round(p!.x)},${round(p!.y)}`)
      .sort()
      .join('|')
    if (seenBorders.has(key)) continue
    seenBorders.add(key)
    borderPaths.push(pathOf(points, false))
  }
}

const output = `// Generated by scripts/build-states.ts from src/data/states.ts and Natural Earth 1:50m land. Do not edit.

import type { StateId } from './states.ts'

export type StateShape = {
  /** The state's land, in map units (see src/ui/map/projection.ts). */
  fill: string
  /** Its land borders (not its coast), for the coloured band inside them. */
  band: string
  /** Bounding box in map units: left, top, right, bottom. */
  box: readonly [number, number, number, number]
}

export const STATE_SHAPES: Partial<Record<StateId, StateShape>> = {
${built.map(({ stateId, fill, band, box }) => `  ${stateId}: {\n    fill: '${fill}',\n    band: '${band}',\n    box: [${box.join(', ')}],\n  },`).join('\n')}
}

/** Every land border between states, once, as one dashed line. */
export const STATE_BORDERS =
  '${borderPaths.join('')}'
`
writeFileSync(new URL('../src/data/stateShapes.ts', import.meta.url), output)
console.log(`${built.length} states, ${output.length} bytes`)
