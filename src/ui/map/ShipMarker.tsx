import type { MapPoint } from './projection.ts'

type ShipMarkerProps = { at: MapPoint; heading: number; rocking: boolean }

/** A small ship seen from above, bow pointing along `heading`. */
export const ShipMarker = ({ at, heading, rocking }: ShipMarkerProps) => (
  <g transform={`translate(${at.x} ${at.y}) rotate(${heading}) scale(1.3)`} pointerEvents="none">
    <g className={rocking ? 'map-ship-rock' : undefined}>
      <path
        d="M0 -10 C4 -6 5 -2 5 4 L3 9 L-3 9 L-5 4 C-5 -2 -4 -6 0 -10 Z"
        fill="#7c4a1e"
        stroke="#2b1a0b"
        strokeWidth="1"
      />
      <rect x="-6" y="-3" width="12" height="2.5" rx="1" fill="#f5ecd7" />
      <rect x="-4.5" y="3" width="9" height="2" rx="1" fill="#f5ecd7" />
    </g>
  </g>
)
