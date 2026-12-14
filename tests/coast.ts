import { LAND_PATH } from '../src/data/coastline.ts'
import { SEA_CHANNELS, WORLD_CHANNELS } from '../src/data/seaChannels.ts'
import { project, type MapPoint } from '../src/ui/map/projection.ts'

const coastRings: MapPoint[][] = LAND_PATH.split('Z')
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

/** Even–odd ray casting against every drawn land outline. */
export const isOnLand = ({ x, y }: MapPoint): boolean => {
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

/** Points every half map unit along a polyline. */
export const samples = (path: readonly MapPoint[]): MapPoint[] =>
  path.slice(1).flatMap((b, i) => {
    const a = path[i] ?? b
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2)
    return Array.from({ length: steps }, (_, s) => ({
      x: a.x + ((b.x - a.x) * s) / steps,
      y: a.y + ((b.y - a.y) * s) / steps,
    }))
  })

/** Straits and estuaries carved by hand are narrower than the drawn coastline shows. */
const CHANNEL_RADIUS = 3

export const inCarvedChannel = (p: MapPoint): boolean =>
  [...Object.values(SEA_CHANNELS), ...Object.values(WORLD_CHANNELS)].some((line) =>
    samples(line.map(project)).some((c) => Math.hypot(p.x - c.x, p.y - c.y) < CHANNEL_RADIUS),
  )
