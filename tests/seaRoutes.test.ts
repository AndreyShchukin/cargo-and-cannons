import { describe, expect, it } from 'vitest'
import { COASTLINE_PATH } from '../src/data/coastline.ts'
import { PORT_IDS } from '../src/data/ports.ts'
import { findRoute } from '../src/engine/travel.ts'
import type { MapPoint } from '../src/ui/map/projection.ts'
import { voyagePath } from '../src/ui/map/voyagePath.ts'

/** Ports sit on the coast or up an estuary, so the first and last stretch may touch land. */
const HARBOUR_RADIUS = 9

const coastRings: MapPoint[][] = COASTLINE_PATH.split('Z')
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

/** Even–odd ray casting against every land outline. */
const isOnLand = ({ x, y }: MapPoint): boolean => {
  let inside = false
  for (const ring of coastRings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]
      const b = ring[j]
      if (!a || !b) continue
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
    }
  }
  return inside
}

const samples = (path: readonly MapPoint[]): MapPoint[] =>
  path.slice(1).flatMap((b, i) => {
    const a = path[i] ?? b
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2)
    return Array.from({ length: steps }, (_, s) => ({
      x: a.x + ((b.x - a.x) * s) / steps,
      y: a.y + ((b.y - a.y) * s) / steps,
    }))
  })

describe('sea routes on the map', () => {
  const pairs = PORT_IDS.flatMap((from) =>
    PORT_IDS.filter((to) => from < to).map((to) => [from, to] as const),
  )

  it.each(pairs)('%s to %s stays at sea', (from, to) => {
    const path = voyagePath(findRoute(from, to))
    const start = path[0]
    const end = path.at(-1)
    if (!start || !end) throw new Error('empty path')
    const away = (p: MapPoint) =>
      Math.hypot(p.x - start.x, p.y - start.y) > HARBOUR_RADIUS &&
      Math.hypot(p.x - end.x, p.y - end.y) > HARBOUR_RADIUS
    const onLand = samples(path).filter(away).filter(isOnLand)
    expect(onLand.map(({ x, y }) => `${x.toFixed(0)},${y.toFixed(0)}`)).toEqual([])
  })
})
