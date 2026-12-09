import type { NpcKind } from '../../data/fleet.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { SHIP_SCALE, type ShipLook } from '../ships/shipLooks.ts'
import { PICK_CURSOR } from './cursors.ts'
import { flipStyle, pose } from './shipPose.ts'
import type { MapPoint } from './projection.ts'

type NpcShipMarkerProps = {
  kind: NpcKind
  type: ShipTypeId
  label: string
  at: MapPoint
  heading: number
  onHover: (isOver: boolean) => void
  onSelect: () => void
}

const INK = '#2f1e0f'

/** Muted old-map inks: walnut merchants, slate navies, tarred pirates. */
const LOOKS = {
  trader: { hull: '#7a5230', hullDark: '#4a3019', sail: '#efe3c4', pennant: '#5f6b33' },
  navy: {
    hull: '#4e3b28',
    hullDark: '#2c2116',
    sail: '#e9dcbc',
    pennant: '#3f5a66',
    trim: '#a98a4a',
  },
  pirate: { hull: '#2f2a26', hullDark: '#171412', sail: '#7d6a52', pennant: '#1d1a17' },
} as const satisfies Record<NpcKind, ShipLook>

/** Smaller than the player's ship, so the player's own always stands out. */
const SCALE = 0.5

/** Another ship on the map, drawn like the player's but smaller and in her own colours. */
export const NpcShipMarker = ({
  kind,
  type,
  label,
  at,
  heading,
  onHover,
  onSelect,
}: NpcShipMarkerProps) => {
  const { facing, tilt } = pose(heading)
  return (
    <g
      transform={`translate(${at.x} ${at.y}) rotate(${tilt}) scale(${SCALE * SHIP_SCALE[type]})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      className="outline-none"
      style={{ cursor: PICK_CURSOR }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <circle cy="-10" r="22" fill="transparent" />
      <ellipse cx="0" cy="2.4" rx="15" ry="2.2" fill={INK} opacity="0.2" />
      <g className="map-ship-rock">
        <g style={flipStyle(facing)}>
          <ShipFigure type={type} look={LOOKS[kind]} />
        </g>
      </g>
    </g>
  )
}
