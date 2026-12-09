import { memo, type CSSProperties } from 'react'
import { MAP_HEIGHT, type MapPoint } from './projection.ts'
import { MAP_INK } from './palette.ts'

/** A wave mark: two small ink crests, as engravers drew the sea. */
const WAVE_PATH = 'M-7 0 q1.75 -3 3.5 0 t3.5 0 M0.5 0 q1.75 -3 3.5 0 t3.5 0'

/** Wave cycle in seconds; groups start at different moments so a few show at a time. */
const WAVE_CYCLE = 7

/**
 * Waves rise and fall in a handful of groups, not one by one: a phone
 * restyles each moving thing on every frame, and hundreds of them cost more
 * than the whole map.
 */
const WAVE_GROUPS = 6

/** Shadows of high clouds drifting across the sheet: [y, size, seconds per crossing, start offset]. */
const CLOUDS = [
  [0.22, 120, 140, 0],
  [0.58, 160, 190, -70],
  [0.85, 100, 160, -120],
] as const

const waveStyle = (group: number): CSSProperties => ({
  animationDelay: `${-((group * 2.618) % WAVE_CYCLE).toFixed(2)}s`,
  animationDuration: `${WAVE_CYCLE + (group % 3)}s`,
})

type MapAmbienceProps = {
  /** Where wave marks show: only in waters the player has seen. */
  waves: readonly MapPoint[]
}

/** Decorative motion under the routes and ports; ignores the pointer. */
export const MapAmbience = memo(({ waves }: MapAmbienceProps) => (
  <g pointerEvents="none" aria-hidden="true">
    <defs>
      {/* a soft-edged shadow drawn with a gradient: a blur filter would be redrawn every frame */}
      <radialGradient id="map-cloud-shade">
        <stop offset="0" stopColor={MAP_INK.brown} stopOpacity="0.05" />
        <stop offset="0.55" stopColor={MAP_INK.brown} stopOpacity="0.03" />
        <stop offset="1" stopColor={MAP_INK.brown} stopOpacity="0" />
      </radialGradient>
    </defs>
    {Array.from({ length: WAVE_GROUPS }, (_, group) => (
      <g
        key={group}
        className="map-wave"
        style={waveStyle(group)}
        fill="none"
        stroke={MAP_INK.brown}
        strokeWidth="0.8"
        strokeLinecap="round"
      >
        {waves
          .filter((_, index) => index % WAVE_GROUPS === group)
          .map(({ x, y }) => (
            <path key={`${x}-${y}`} transform={`translate(${x} ${y})`} d={WAVE_PATH} />
          ))}
      </g>
    ))}
    {CLOUDS.map(([y, size, seconds, offset]) => (
      <ellipse
        key={y}
        className="map-cloud"
        style={{
          animationDuration: `${seconds}s`,
          animationDelay: `${offset}s`,
        }}
        cx="0"
        cy={y * MAP_HEIGHT}
        rx={size * 1.4}
        ry={size * 0.7}
        fill="url(#map-cloud-shade)"
      />
    ))}
  </g>
))
