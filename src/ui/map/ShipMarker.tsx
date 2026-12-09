import type { CSSProperties } from 'react'
import type { MapPoint } from './projection.ts'
import { PICK_CURSOR } from './cursors.ts'

type ShipMarkerProps = {
  at: MapPoint
  /** Course in degrees clockwise from north. */
  heading: number
  /** Gently sways on the swell; on by default. */
  rocking?: boolean
  onClick?: (() => void) | undefined
}

/** How far the ship tilts its bow up or down when sailing north or south. */
const MAX_TILT = 16
const SCALE = 0.62

const HULL = '#6b3f1d'
const HULL_DARK = '#3d2410'
const TRIM = '#c99a3b'
const SAIL = '#f3e8cc'
const SAIL_SHADE = '#d9c9a3'
const INK = '#2f1e0f'
const PENNANT = '#a3271d'

/**
 * Old maps draw ships from the side, sailing left or right. The ship faces
 * east or west by its course and tilts a little when the course runs north
 * or south, instead of spinning like a compass needle.
 */
const pose = (heading: number): { facing: 1 | -1; tilt: number } => {
  const course = ((heading % 360) + 360) % 360
  const facing = course < 180 ? 1 : -1
  const fromAbeam = facing === 1 ? course - 90 : 270 - course
  return { facing, tilt: Math.max(-MAX_TILT, Math.min(MAX_TILT, fromAbeam * 0.2)) * facing }
}

const flipStyle = (facing: 1 | -1): CSSProperties => ({
  transform: `scaleX(${facing})`,
  transformBox: 'fill-box',
  transformOrigin: 'center',
  transition: 'transform 0.5s ease-in-out',
})

/** A three-masted galleon with bellied sails, drawn facing east with the waterline at y = 0. */
const Galleon = () => (
  <g stroke={INK} strokeWidth="0.6" strokeLinejoin="round" strokeLinecap="round">
    {/* wake */}
    <path d="M-19 2.2 q2 -1.1 4 0 t4 0 M10 2.2 q2 -1.1 4 0 t4 0" fill="none" opacity="0.5" />
    {/* masts and bowsprit */}
    <path d="M0 -4 V-27 M7.5 -4 V-22 M-9 -7 V-20 M12 -5 L21 -10" fill="none" strokeWidth="0.9" />
    {/* rigging */}
    <path
      d="M0 -27 L-15 -10 M0 -27 L12 -5 M7.5 -22 L21 -10 M-9 -20 L-15 -10"
      fill="none"
      strokeWidth="0.3"
      opacity="0.7"
    />
    {/* mizzen lateen sail */}
    <path d="M-8.6 -20 L-14.5 -8.5 L-8.6 -8.5 Z" fill={SAIL_SHADE} />
    {/* main course and topsail */}
    <path d="M-6 -8.5 Q0 -6.5 6 -8.5 L5 -15 Q0 -13.2 -5 -15 Z" fill={SAIL} />
    <path d="M-4.6 -16.2 Q0 -14.6 4.6 -16.2 L3.6 -22.5 Q0 -21.2 -3.6 -22.5 Z" fill={SAIL} />
    {/* fore course and topsail */}
    <path d="M3 -8 Q7.5 -6.4 12 -8 L11 -13.6 Q7.5 -12.2 4 -13.6 Z" fill={SAIL} />
    <path d="M4.4 -14.8 Q7.5 -13.6 10.6 -14.8 L9.8 -19.4 Q7.5 -18.4 5.2 -19.4 Z" fill={SAIL} />
    {/* spritsail under the bowsprit */}
    <path d="M15.5 -7.4 L19.5 -9.6 L19 -6.4 L15.8 -5.4 Z" fill={SAIL_SHADE} />
    {/* sail seams */}
    <path
      d="M0 -14 V-7 M0 -21.5 V-15.2 M7.5 -12.8 V-7.2 M7.5 -18.8 V-14.2"
      fill="none"
      strokeWidth="0.3"
      opacity="0.6"
    />
    {/* pennants streaming aft */}
    <path d="M0 -27 L-5.5 -26.2 L0 -25.4 Z" fill={PENNANT} strokeWidth="0.3" />
    <path d="M7.5 -22 L3.5 -21.4 L7.5 -20.8 Z" fill={PENNANT} strokeWidth="0.3" />
    <path d="M-9 -20 L-12.5 -19.5 L-9 -19 Z" fill={PENNANT} strokeWidth="0.3" />
    {/* hull: high stern castle aft, forecastle forward */}
    <path
      d="M-16 -10.5 L-10 -10.5 L-10 -7.5 L-8 -5 L8 -5 L8 -6.8 L12.5 -6.8 L16 -6.2 L12.6 1.2 Q0 3.2 -12.5 1.2 L-15 -3.5 Z"
      fill={HULL}
    />
    <path d="M-15 -3.5 L-12.5 1.2 Q0 3.2 12.6 1.2 L13.8 -1.4 Q0 0.6 -14 -1.6 Z" fill={HULL_DARK} />
    {/* gilded wale and gun ports */}
    <path d="M-15.4 -5.2 Q0 -2.4 14.8 -4" fill="none" stroke={TRIM} strokeWidth="0.8" />
    <g fill={HULL_DARK} stroke="none">
      <rect x="-9" y="-3.2" width="1.4" height="1.2" />
      <rect x="-4.5" y="-2.8" width="1.4" height="1.2" />
      <rect x="0" y="-2.7" width="1.4" height="1.2" />
      <rect x="4.5" y="-2.8" width="1.4" height="1.2" />
      <rect x="9" y="-3.2" width="1.4" height="1.2" />
    </g>
    {/* stern lantern */}
    <circle cx="-16" cy="-11.6" r="0.9" fill={TRIM} strokeWidth="0.3" />
  </g>
)

export const ShipMarker = ({ at, heading, rocking = true, onClick }: ShipMarkerProps) => {
  const { facing, tilt } = pose(heading)
  return (
    <g
      transform={`translate(${at.x} ${at.y}) rotate(${tilt}) scale(${SCALE})`}
      pointerEvents={onClick ? undefined : 'none'}
      style={onClick ? { cursor: PICK_CURSOR } : undefined}
      onClick={(event) => {
        if (!onClick) return
        event.stopPropagation()
        onClick()
      }}
      role={onClick ? 'button' : undefined}
      aria-label={onClick ? 'Мій корабель' : undefined}
    >
      <g className={rocking ? 'map-ship-rock' : undefined}>
        <g style={flipStyle(facing)}>
          <Galleon />
        </g>
      </g>
    </g>
  )
}
