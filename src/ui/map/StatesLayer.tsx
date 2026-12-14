import { memo } from 'react'
import { STATE_BORDERS, STATE_SHAPES, type StateShape } from '../../data/stateShapes.ts'
import { MAPPED_STATE_IDS, type StateId } from '../../data/states.ts'
import { CoatOfArms } from './CoatOfArms.tsx'
import {
  capitalLabel,
  INLAND_CAPITALS,
  LAND_LABELS,
  NATURE_LABELS,
  stateMark,
  WORLD_LABELS,
  WORLD_STATE_LABELS,
} from './labels.ts'
import { MapText } from './MapText.tsx'
import { MAP_INK } from './palette.ts'
import type { MapView } from './mapView.ts'
import type { MapTier } from './mapTier.ts'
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
  muscovy: '#8f5a3a',
  safavid: '#5e8a6a',
  mughal: '#b0743a',
  nogai: '#a89060',
  kazakh: '#8a7a4a',
  khiva: '#9a6a8a',
  bukhara: '#6a7aa0',
  ahmadnagar: '#8a5a6a',
  golconda: '#a87a3a',
  bijapur: '#5a7a8a',
  vijayanagara: '#9a5a3a',
  kandy: '#7a6a3a',
  tibet: '#8a6a9a',
  yarkent: '#7a8a5a',
  mongols: '#9a7a4a',
  ming: '#b8863a',
  joseon: '#5a7a9a',
  japan: '#a8503a',
  daiViet: '#7a9a6a',
  lanXang: '#a87a6a',
  cambodia: '#6a6aa0',
  ayutthaya: '#b09040',
  toungoo: '#7a5a8a',
  aceh: '#5a8a7a',
  johor: '#a86a4a',
  banten: '#7a7a3a',
  mataram: '#9a5a5a',
  brunei: '#5a7aa0',
  maguindanao: '#8a8a4a',
  ternate: '#a8603a',
  ethiopia: '#7a8a3a',
  funj: '#a87a5a',
  ajuran: '#6a8a9a',
  bornu: '#9a6a3a',
  mali: '#8a7a3a',
  oyo: '#7a5a7a',
  benin: '#a85a4a',
  kongo: '#5a7a6a',
  ndongo: '#9a8a5a',
  mutapa: '#8a5a3a',
} as const satisfies Record<StateId, string>

type StatesLayerProps = {
  /** The part of the map on screen: only states there get their border band. */
  view: MapView
  tier: MapTier
}

const isInView = (view: MapView, [left, top, right, bottom]: StateShape['box']): boolean =>
  left <= view.x + view.width && right >= view.x && top <= view.y + view.height && bottom >= view.y

/**
 * Each state's land with a watercolour wash, a stronger band inside its
 * land borders and a dashed ink line along them. The shapes are cut to the
 * land beforehand (scripts/build-states.ts); only the band needs a clip, so
 * it is drawn up close and only for the states on screen.
 */
export const StatesLayer = memo(({ view, tier }: StatesLayerProps) => {
  const shown = MAPPED_STATE_IDS.flatMap((stateId) => {
    const shape = STATE_SHAPES[stateId]
    return shape && isInView(view, shape.box) ? [{ stateId, shape }] : []
  })
  return (
    <g pointerEvents="none" aria-hidden="true">
      {shown.map(({ stateId, shape }) => (
        <path
          key={stateId}
          d={shape.fill}
          fill={STATE_TINT[stateId]}
          // no border band from far out, so the wash is a little stronger
          opacity={tier === 'near' ? 0.12 : 0.2}
        />
      ))}
      {tier === 'near' && (
        <>
          <defs>
            {shown.map(({ stateId, shape }) => (
              <clipPath key={stateId} id={`map-state-${stateId}`}>
                <path d={shape.fill} />
              </clipPath>
            ))}
          </defs>
          {shown.map(({ stateId, shape }) => (
            <path
              key={stateId}
              d={shape.band}
              clipPath={`url(#map-state-${stateId})`}
              fill="none"
              stroke={STATE_TINT[stateId]}
              strokeWidth="7"
              strokeLinejoin="round"
              opacity="0.4"
            />
          ))}
        </>
      )}
      <path
        d={STATE_BORDERS}
        fill="none"
        stroke={MAP_INK.brown}
        strokeWidth={tier === 'near' ? 0.7 : 1.6}
        strokeDasharray={tier === 'near' ? '2.2 1.6' : '5 3.5'}
        strokeLinejoin="round"
        opacity="0.75"
      />
    </g>
  )
})

/** State names with their arms. */
export const StateLabels = () => (
  <g pointerEvents="none" aria-hidden="true">
    {MAPPED_STATE_IDS.map((stateId) => {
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
    {[...NATURE_LABELS, ...LAND_LABELS].map((label) => (
      <MapText key={label.id} label={label} />
    ))}
  </g>
)

/** Oceans, great seas and the lines of the sphere, set large for the whole world. */
export const WorldLabels = () => (
  <g aria-hidden="true">
    {[...WORLD_LABELS, ...WORLD_STATE_LABELS].map((label) => (
      <MapText key={label.id} label={label} />
    ))}
  </g>
)
