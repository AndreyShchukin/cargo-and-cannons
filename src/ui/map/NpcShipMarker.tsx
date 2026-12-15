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
  /** Reach of a tap around the ship, in map units. */
  hitRadius: number
  /** Escorts sailing with her, drawn astern on either quarter. */
  escorts?: readonly ShipTypeId[] | undefined
}

/** Where each escort sails relative to her leader, in the leader's own drawing units (bow to the right). */
const ESCORT_STATIONS = [
  { x: -30, y: 7 },
  { x: -24, y: -8 },
] as const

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
  hitRadius,
  escorts = [],
}: NpcShipMarkerProps) => {
  const { facing, tilt } = pose(heading)
  const scale = SCALE * SHIP_SCALE[type]
  return (
    <g
      transform={`translate(${at.x} ${at.y}) rotate(${tilt}) scale(${scale})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      className="outline-none"
      style={{ cursor: ATTACK_CURSOR }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <circle cy="-10" r={Math.max(22, hitRadius / scale)} fill="transparent" />
      <ellipse cx="0" cy="2.4" rx="15" ry="2.2" fill={INK} opacity="0.2" />
      <g className="map-ship-rock">
        <g style={flipStyle(facing)}>
          {escorts.map((escort, i) => {
            const station = ESCORT_STATIONS[i % ESCORT_STATIONS.length] ?? ESCORT_STATIONS[0]
            return (
              <g
                key={i}
                transform={`translate(${station.x} ${station.y}) scale(${(0.8 * SHIP_SCALE[escort]) / SHIP_SCALE[type]})`}
              >
                <ShipFigure type={escort} look={NPC_LOOKS[kind]} />
              </g>
            )
          })}
          <ShipFigure type={type} look={NPC_LOOKS[kind]} />
        </g>
      </g>
    </g>
  )
}
