import { ISLAND_POSITION } from '../../data/island.ts'
import { PICK_CURSOR } from './cursors.ts'
import type { MapLabel } from './labels.ts'
import { MapText } from './MapText.tsx'
import { MAP_INK } from './palette.ts'
import { project } from './projection.ts'

const ISLAND_AT = project(ISLAND_POSITION)

const NO_TOWN = ['Острів Святого', 'Брендана']

const labelOf = (townName: string | undefined): MapLabel => ({
  id: 'island',
  kind: 'port',
  lines: townName ? [townName] : NO_TOWN,
  at: { x: ISLAND_AT.x - 15, y: ISLAND_AT.y - 1 },
  anchor: 'end',
  fontSize: 13,
  letterSpacing: 0,
  italic: false,
  rotate: 0,
})

type IslandMarkerProps = {
  isSelected: boolean
  /** The town's name, once it has one. */
  townName?: string | undefined
  showName: boolean
  markScale: number
  /** Reach of a tap around the island, in map units. */
  hitRadius: number
  onSelect: () => void
}

/** The island no printed chart shows, drawn in by the captain's own hand: a peak in a dashed ring of fog. */
export const IslandMarker = ({
  isSelected,
  townName,
  showName,
  markScale,
  hitRadius,
  onSelect,
}: IslandMarkerProps) => (
  <g
    role="button"
    tabIndex={0}
    aria-label={townName ? `${townName}, острів Святого Брендана` : 'Острів Святого Брендана'}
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
    <circle cx={ISLAND_AT.x} cy={ISLAND_AT.y} r={hitRadius} fill="transparent" />
    <g
      transform={`translate(${ISLAND_AT.x} ${ISLAND_AT.y}) scale(${markScale})`}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse
        rx="13"
        ry="7.5"
        cy="1.5"
        fill={MAP_INK.paper}
        fillOpacity="0.55"
        stroke={isSelected ? MAP_INK.red : MAP_INK.brown}
        strokeWidth={isSelected ? 1.6 : 0.9}
        strokeDasharray="2.6 2"
      />
      <path
        d="M-9 4Q-5 2.5 -3.5 -2L0.5 -9L3 -5.5L5 -1Q6.5 2.5 9 4Q0 6.5 -9 4Z"
        fill="#b7a06c"
        stroke={MAP_INK.brown}
        strokeWidth="1"
      />
      <path d="M0.5 -9L1 -3L-1 1.5L1 5.2Q6 5 9 4Q6.5 2.5 5 -1L3 -5.5Z" fill="#7d6a44" opacity="0.6" />
    </g>
    {showName && <MapText label={labelOf(townName)} bold={isSelected} clickable />}
  </g>
)
