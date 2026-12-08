import { describe, expect, it } from 'vitest'
import { PORT_IDS } from '../src/data/ports.ts'
import { findRoute } from '../src/engine/travel.ts'
import type { MapPoint } from '../src/ui/map/projection.ts'
import { voyagePath } from '../src/ui/map/voyagePath.ts'
import { isOnLand, samples } from './coast.ts'

/** Ports sit on the coast or up an estuary, so the first and last stretch may touch land. */
const HARBOUR_RADIUS = 9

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
