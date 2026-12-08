import { COASTLINE_PATH } from '../../data/coastline.ts'
import type { GeoPoint } from '../../data/map.ts'
import { CAPITALS, STATE_IDS, STATES, type StateId } from '../../data/states.ts'
import { CoatOfArms } from './CoatOfArms.tsx'
import { MAP_INK } from './palette.ts'
import { project } from './projection.ts'

/** Watercolour wash of each state, as colourists tinted printed maps. */
const STATE_TINT = {
  spain: '#c9962c',
  france: '#3d6ea8',
  england: '#b8433a',
  scotland: '#3f8a83',
  empire: '#a88a2a',
  spanishNetherlands: '#c9962c',
  dutchRepublic: '#d9822b',
  poland: '#a8394f',
  ottoman: '#4f8a3c',
  venice: '#8a4f9e',
  papalStates: '#d1b14a',
  genoa: '#c25a5a',
  denmark: '#b84a3a',
  sweden: '#3a64a8',
  morocco: '#a8572f',
} as const satisfies Record<StateId, string>

type LabelStyle = {
  lines: readonly string[]
  fontSize: number
  armsSize: number
}

const large = (name: string): LabelStyle => ({
  lines: [name],
  fontSize: 8.5,
  armsSize: 15,
})

/**
 * How each state's name is set. Small states get a small two-line name;
 * Genoa shows only its arms, since the port of the same name is labelled.
 */
const LABEL_STYLE = {
  spain: large('ІСПАНІЯ'),
  france: large('ФРАНЦІЯ'),
  england: large('АНГЛІЯ'),
  scotland: large('ШОТЛАНДІЯ'),
  empire: {
    lines: ['СВЯЩЕННА РИМСЬКА', 'ІМПЕРІЯ'],
    fontSize: 8.5,
    armsSize: 15,
  },
  spanishNetherlands: {
    lines: ['ІСПАНСЬКІ', 'НІДЕРЛАНДИ'],
    fontSize: 6,
    armsSize: 10,
  },
  dutchRepublic: {
    lines: ['СПОЛУЧЕНІ', 'ПРОВІНЦІЇ'],
    fontSize: 6,
    armsSize: 10,
  },
  poland: large('РІЧ ПОСПОЛИТА'),
  ottoman: large('ОСМАНСЬКА ІМПЕРІЯ'),
  venice: { lines: ['ВЕНЕЦІЯ'], fontSize: 6, armsSize: 10 },
  papalStates: { lines: ['ПАПСЬКА', 'ДЕРЖАВА'], fontSize: 6, armsSize: 10 },
  genoa: { lines: [], fontSize: 6, armsSize: 10 },
  denmark: large('ДАНІЯ'),
  sweden: large('ШВЕЦІЯ'),
  morocco: large('МАРОККО'),
} as const satisfies Record<StateId, LabelStyle>

const outlinePath = (outline: readonly GeoPoint[]): string =>
  `M${outline
    .map(project)
    .map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('L')}Z`

const statePath = (stateId: StateId): string =>
  STATES[stateId].territories.map(outlinePath).join('')

/** States are drawn on land only: their outlines run out to sea and get clipped by the coast. */
export const StatesLayer = () => (
  <g pointerEvents="none" aria-hidden="true">
    <defs>
      <clipPath id="map-land">
        <path d={COASTLINE_PATH} />
      </clipPath>
      {STATE_IDS.map((stateId) => (
        <clipPath key={stateId} id={`map-state-${stateId}`}>
          <path d={statePath(stateId)} />
        </clipPath>
      ))}
    </defs>
    <g clipPath="url(#map-land)">
      {STATE_IDS.map((stateId) => (
        <g key={stateId} clipPath={`url(#map-state-${stateId})`}>
          <path d={statePath(stateId)} fill={STATE_TINT[stateId]} opacity="0.1" />
          {/* a stronger band along the inside of the border */}
          <path
            d={statePath(stateId)}
            fill="none"
            stroke={STATE_TINT[stateId]}
            strokeWidth="7"
            strokeLinejoin="round"
            opacity="0.4"
          />
        </g>
      ))}
      {STATE_IDS.map((stateId) => (
        <path
          key={stateId}
          d={statePath(stateId)}
          fill="none"
          stroke={MAP_INK.brown}
          strokeWidth="0.7"
          strokeDasharray="2.2 1.6"
          strokeLinejoin="round"
          opacity="0.75"
        />
      ))}
    </g>
  </g>
)

/** State names with their arms. Drawn above the routes' layer of sea, below ports. */
export const StateLabels = () => (
  <g pointerEvents="none" aria-hidden="true">
    {STATE_IDS.map((stateId) => {
      const { x, y } = project(STATES[stateId].labelAt)
      const { lines, fontSize, armsSize } = LABEL_STYLE[stateId]
      return (
        <g key={stateId}>
          <CoatOfArms stateId={stateId} x={x} y={y - armsSize / 2 - 1} size={armsSize} />
          {lines.map((line, index) => (
            <text
              key={line}
              x={x}
              y={y + fontSize * (1.1 + index * 1.15)}
              textAnchor="middle"
              fontSize={fontSize}
              letterSpacing={fontSize * 0.18}
              fill={MAP_INK.brown}
              stroke={MAP_INK.paper}
              strokeWidth="2.5"
              paintOrder="stroke"
            >
              {line}
            </text>
          ))}
        </g>
      )
    })}
  </g>
)

/** Capitals: a small castle mark, smaller than ports so they never look like a place to sail. */
export const CapitalMarkers = () => (
  <g pointerEvents="none" aria-hidden="true">
    {CAPITALS.map(({ name, position, stateId }) => {
      const { x, y } = project(position)
      const sharesStateName = name === STATES[stateId].name
      return (
        <g key={name}>
          <path
            transform={`translate(${x} ${y})`}
            d="M-3 2 V-1.5 H-2 V-2.8 H-1 V-1.5 H1 V-2.8 H2 V-1.5 H3 V2 Z"
            fill={MAP_INK.brown}
            stroke={MAP_INK.paper}
            strokeWidth="0.6"
          />
          {!sharesStateName && (
            <text
              x={x + 5}
              y={y + 3}
              fontSize="8"
              fontStyle="italic"
              fill={MAP_INK.brown}
              stroke={MAP_INK.paper}
              strokeWidth="2.2"
              paintOrder="stroke"
            >
              {name}
            </text>
          )}
        </g>
      )
    })}
  </g>
)
