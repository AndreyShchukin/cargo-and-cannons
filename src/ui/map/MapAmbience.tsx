import type { CSSProperties } from 'react'
import { MAP_HEIGHT } from './projection.ts'
import { MAP_INK } from './palette.ts'
import { WAVE_SPOTS } from './seaDecor.ts'

/** A wave mark: two small ink crests, as engravers drew the sea. */
const WAVE_PATH = 'M-7 0 q1.75 -3 3.5 0 t3.5 0 M0.5 0 q1.75 -3 3.5 0 t3.5 0'

/** Wave cycle in seconds; spots start at different moments so a few show at a time. */
const WAVE_CYCLE = 7

/** Shadows of high clouds drifting across the sheet: [y, size, seconds per crossing, start offset]. */
const CLOUDS = [
  [0.22, 120, 140, 0],
  [0.58, 160, 190, -70],
  [0.85, 100, 160, -120],
] as const

const waveStyle = (index: number): CSSProperties => ({
  animationDelay: `${-((index * 2.618) % WAVE_CYCLE).toFixed(2)}s`,
  animationDuration: `${WAVE_CYCLE + (index % 3)}s`,
})

/** Decorative motion under the routes and ports; ignores the pointer. */
export const MapAmbience = () => (
  <g pointerEvents="none" aria-hidden="true">
    <defs>
      <filter id="map-cloud-blur" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="28" />
      </filter>
    </defs>
    {WAVE_SPOTS.map(({ x, y }, index) => (
      <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
        <path
          className="map-wave"
          style={waveStyle(index)}
          d={WAVE_PATH}
          fill="none"
          stroke={MAP_INK.brown}
          strokeWidth="0.8"
          strokeLinecap="round"
        />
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
        rx={size}
        ry={size * 0.45}
        fill={MAP_INK.brown}
        opacity="0.07"
        filter="url(#map-cloud-blur)"
      />
    ))}
  </g>
)
