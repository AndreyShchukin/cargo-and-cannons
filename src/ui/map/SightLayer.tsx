import { memo } from 'react'
import { MAP_INK } from './palette.ts'
import { MAP_HEIGHT, MAP_WIDTH, type MapPoint } from './projection.ts'

type SightLayerProps = {
  /** Where the lookout stands: the ship, or the port she lies in. */
  sight: MapPoint
  /** How far the lookout sees, in map units. */
  radius: number
}

/** How soft the edge of the lookout's circle is, in map units. */
const EDGE_SOFTNESS = 8

/** How thick the haze is beyond the lookout's sight: the chart still reads through it. */
const HAZE_OPACITY = 0.11

/** The haze is redrawn only once the ship has moved this far, in map units. */
export const SIGHT_STEP = 3

/**
 * A light parchment haze over the whole chart except the circle the lookout
 * sees. Coasts, states and names are always known; only what sails there is
 * hidden. One gradient fill, no mask or blur, so a phone draws it cheaply.
 */
export const SightLayer = memo(({ sight, radius }: SightLayerProps) => {
  const outer = radius + EDGE_SOFTNESS
  const clearUntil = (radius - EDGE_SOFTNESS) / outer
  return (
    <g pointerEvents="none">
      <defs>
        <radialGradient
          id="sight-haze"
          gradientUnits="userSpaceOnUse"
          cx={sight.x}
          cy={sight.y}
          r={outer}
        >
          <stop offset="0" stopColor={MAP_INK.paper} stopOpacity="0" />
          <stop offset={clearUntil} stopColor={MAP_INK.paper} stopOpacity="0" />
          <stop offset="1" stopColor={MAP_INK.paper} stopOpacity={HAZE_OPACITY} />
        </radialGradient>
      </defs>
      <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#sight-haze)" />
      <circle cx={sight.x} cy={sight.y} r={radius} fill="none" stroke="#ffe4a0" strokeWidth="1.1" strokeDasharray="2 4" opacity="0.75" />
    </g>
  )
})
