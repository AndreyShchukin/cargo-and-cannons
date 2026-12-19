import { memo, useMemo, type CSSProperties } from 'react'
import type { MapView } from './mapView.ts'
import { MAP_HEIGHT, MAP_WIDTH, type MapPoint } from './projection.ts'
import { MAP_INK } from './palette.ts'

/** A wave mark: two small ink crests, as engravers drew the sea. */
const WAVE_PATH = 'q1.75 -3 3.5 0 t3.5 0 m0.5 0 q1.75 -3 3.5 0 t3.5 0'

/** Wave cycle in seconds; groups start at different moments so a few show at a time. */
const WAVE_CYCLE = 7

/**
 * Waves rise and fall in a handful of groups, not one by one: a phone
 * restyles each moving thing on every frame, and hundreds of them cost more
 * than the whole map.
 */
const WAVE_GROUPS = 6

/** Shadows of high clouds drifting east: [y, size, seconds per crossing, start offset]. */
const CLOUDS = [
  [0.22, 120, 140, 0],
  [0.58, 160, 190, -70],
  [0.85, 100, 160, -120],
] as const

/**
 * The clouds above cross a patch this big in map units (the CSS animation
 * moves them 1260 units); the patch repeats over the whole world, and each
 * cloud's copies move as one group, so a phone restyles three things.
 */
const CLOUD_PATCH = { width: 1260, height: 840 }

const CLOUD_COPIES: readonly MapPoint[] = Array.from(
  { length: Math.ceil(MAP_WIDTH / CLOUD_PATCH.width) * Math.ceil(MAP_HEIGHT / CLOUD_PATCH.height) },
  (_, i) => {
    const across = Math.ceil(MAP_WIDTH / CLOUD_PATCH.width)
    return { x: (i % across) * CLOUD_PATCH.width, y: Math.floor(i / across) * CLOUD_PATCH.height }
  },
)

/** Waves are drawn only this close around the screen, in blocks of this many map units. */
const WAVE_BLOCK = 256

const waveStyle = (group: number): CSSProperties => ({
  animationDelay: `${-((group * 2.618) % WAVE_CYCLE).toFixed(2)}s`,
  animationDuration: `${WAVE_CYCLE + (group % 3)}s`,
})

type MapAmbienceProps = {
  /** Where wave marks may show, over the whole world. */
  waves: readonly MapPoint[]
  /** The part of the map on screen: only waves there are drawn. */
  view: MapView
}

/** Decorative motion under the routes and ports; ignores the pointer. */
export const MapAmbience = ({ waves, view }: MapAmbienceProps) => {
  const left = Math.floor(view.x / WAVE_BLOCK)
  const top = Math.floor(view.y / WAVE_BLOCK)
  const right = Math.ceil((view.x + view.width) / WAVE_BLOCK)
  const bottom = Math.ceil((view.y + view.height) / WAVE_BLOCK)
  // Keep each wave in the same animation phase as the view crosses a block.
  // A single path per phase avoids replacing hundreds of SVG nodes on a drag.
  const paths = useMemo(() => {
    const groups: string[][] = Array.from({ length: WAVE_GROUPS }, () => [])
    waves.forEach(({ x, y }, index) => {
      if (x < left * WAVE_BLOCK || x > right * WAVE_BLOCK ||
          y < top * WAVE_BLOCK || y > bottom * WAVE_BLOCK) return
      groups[index % WAVE_GROUPS]?.push(`M${x - 7} ${y}${WAVE_PATH}`)
    })
    return groups.map((group) => group.join(''))
  }, [waves, left, top, right, bottom])
  return <Ambience paths={paths} />
}

const Ambience = memo(({ paths }: { paths: readonly string[] }) => (
  <g pointerEvents="none" aria-hidden="true">
    <defs>
      {/* a soft-edged shadow drawn with a gradient: a blur filter would be redrawn every frame */}
      <radialGradient id="map-cloud-shade">
        <stop offset="0" stopColor={MAP_INK.brown} stopOpacity="0.05" />
        <stop offset="0.55" stopColor={MAP_INK.brown} stopOpacity="0.03" />
        <stop offset="1" stopColor={MAP_INK.brown} stopOpacity="0" />
      </radialGradient>
    </defs>
    {paths.map((d, group) => (
      <path
        key={group}
        d={d}
        className="map-wave"
        style={waveStyle(group)}
        fill="none"
        stroke="#fff4cb" strokeOpacity="0.5"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
    ))}
    {CLOUDS.map(([y, size, seconds, offset]) => (
      <g
        key={y}
        className="map-cloud"
        style={{
          animationDuration: `${seconds}s`,
          animationDelay: `${offset}s`,
        }}
      >
        {CLOUD_COPIES.map((copy) => (
          <ellipse
            key={`${copy.x}-${copy.y}`}
            cx={copy.x}
            cy={copy.y + y * CLOUD_PATCH.height}
            rx={size * 1.4}
            ry={size * 0.7}
            fill="url(#map-cloud-shade)"
          />
        ))}
      </g>
    ))}
  </g>
))
