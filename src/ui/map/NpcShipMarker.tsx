import type { NpcKind } from '../../data/fleet.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { NPC_LOOKS, SHIP_SCALE } from '../ships/shipLooks.ts'
import { ATTACK_CURSOR } from './cursors.ts'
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
      style={{ cursor: ATTACK_CURSOR }}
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
          <ShipFigure type={type} look={NPC_LOOKS[kind]} />
        </g>
      </g>
    </g>
  )
}
