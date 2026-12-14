import { LAND_PATH } from '../../data/coastline.ts'
import type { GeoPoint } from '../../data/map.ts'
import { STATE_IDS, STATES, type StateId } from '../../data/states.ts'
import { CoatOfArms } from './CoatOfArms.tsx'
import { capitalLabel, INLAND_CAPITALS, NATURE_LABELS, stateMark, WORLD_LABELS } from './labels.ts'
import { MapText } from './MapText.tsx'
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
        <path d={LAND_PATH} />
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

/** State names with their arms. */
export const StateLabels = () => (
  <g pointerEvents="none" aria-hidden="true">
    {STATE_IDS.map((stateId) => {
      const { arms, armsSize, label } = stateMark(stateId)
      return (
        <g key={stateId}>
          <CoatOfArms stateId={stateId} x={arms.x} y={arms.y} size={armsSize} />
          {label.lines.length > 0 && <MapText label={label} />}
        </g>
      )
    })}
  </g>
)

/** Capitals: a small castle mark, smaller than ports so they never look like a place to sail. */
export const CapitalMarkers = () => (
  <g pointerEvents="none" aria-hidden="true">
    {INLAND_CAPITALS.map((capital) => {
      const { x, y } = project(capital.position)
      const label = capitalLabel(capital)
      return (
        <g key={capital.name}>
          <path
            transform={`translate(${x} ${y})`}
            d="M-3 2 V-1.5 H-2 V-2.8 H-1 V-1.5 H1 V-2.8 H2 V-1.5 H3 V2 Z"
            fill={MAP_INK.brown}
            stroke={MAP_INK.paper}
            strokeWidth="0.6"
          />
          {label && <MapText label={label} />}
        </g>
      )
    })}
  </g>
)

/** Seas, the ocean and mountain ranges. */
export const NatureLabels = () => (
  <g aria-hidden="true">
    {NATURE_LABELS.map((label) => (
      <MapText key={label.id} label={label} />
    ))}
  </g>
)

/** Oceans, great seas and the lines of the sphere, set large for the whole world. */
export const WorldLabels = () => (
  <g aria-hidden="true">
    {WORLD_LABELS.map((label) => (
      <MapText key={label.id} label={label} />
    ))}
  </g>
)
