import type { GeoPoint } from '../../data/map.ts'
import { PICK_CURSOR } from '../map/cursors.ts'
import type { MapLabel } from '../map/labels.ts'
import { MapText } from '../map/MapText.tsx'
import { MAP_INK } from '../map/palette.ts'
import { project } from '../map/projection.ts'

type GalleonMarkerProps = {
  at: GeoPoint
  isSelected: boolean
  showName: boolean
  markScale: number
  /** Reach of a tap around the wreck, in map units. */
  hitRadius: number
  onSelect: () => void
}

/** The sunken galleon inked onto the chart where the old diver pointed: masts out of the shoal. */
export const GalleonMarker = ({
  at: place,
  isSelected,
  showName,
  markScale,
  hitRadius,
  onSelect,
}: GalleonMarkerProps) => {
  const at = project(place)
  const label: MapLabel = {
    id: 'galleon',
    kind: 'port',
    lines: ['Затонулий', 'галеон'],
    at: { x: at.x - 13, y: at.y - 1 },
    anchor: 'end',
    fontSize: 13,
    letterSpacing: 0,
    italic: false,
    rotate: 0,
  }
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label="Затонулий галеон"
      aria-pressed={isSelected}
      className="chart-town outline-none"
      style={{ cursor: PICK_CURSOR }}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onSelect()
      }}
    >
      <circle cx={at.x} cy={at.y} r={hitRadius} fill="transparent" />
      <g
        transform={`translate(${at.x} ${at.y}) scale(${markScale})`}
        strokeLinejoin="round"
        strokeLinecap="round"
        stroke={MAP_INK.brown}
      >
        <ellipse
          rx="11"
          ry="6.5"
          cy="2"
          fill={MAP_INK.paper}
          fillOpacity="0.6"
          stroke={isSelected ? MAP_INK.red : MAP_INK.brown}
          strokeWidth={isSelected ? 1.6 : 0.9}
          strokeDasharray="2.6 2"
        />
        <path d="M-8 3L-9 -2.5L-5.5 -1L4 1.5L7.5 3Z" fill="#7a5a34" strokeWidth="0.9" />
        <path d="M-2.5 0L-5 -10M2.5 1.2L1 -6M-7 -6.5L-1.5 -8" fill="none" strokeWidth="1.2" />
        <path
          d="M-9 4.6q2.2 -1.4 4.5 0t4.5 0t4.5 0t4.5 0"
          fill="none"
          stroke="#53666a"
          strokeWidth="1"
        />
      </g>
      {showName && <MapText label={label} bold={isSelected} clickable />}
    </g>
  )
}
