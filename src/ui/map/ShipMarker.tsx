import type { ShipTypeId } from '../../data/ships.ts'
import type { MapPoint } from './projection.ts'
import { PICK_CURSOR } from './cursors.ts'
import { flipStyle, pose } from './shipPose.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK, SHIP_SCALE } from '../ships/shipLooks.ts'

type ShipMarkerProps = {
  type: ShipTypeId
  at: MapPoint
  /** Course in degrees clockwise from north. */
  heading: number
  /** Gently sways on the swell; on by default. */
  rocking?: boolean
  /** Drawn this much bigger, so she still shows on the whole world. */
  scale?: number
  onClick?: (() => void) | undefined
  /** Reach of a tap around the ship, in map units; only when she can be clicked. */
  hitRadius?: number
}

const SCALE = 0.65
const INK = '#2f1e0f'

/**
 * The player's ship on the map, drawn as her type. Old maps draw ships
 * from the side: she faces east or west by her course and tilts a little
 * when it runs north or south.
 */
export const ShipMarker = ({
  type,
  at,
  heading,
  rocking = true,
  scale: enlarge = 1,
  onClick,
  hitRadius = 0,
}: ShipMarkerProps) => {
  const { facing, tilt } = pose(heading)
  const scale = SCALE * SHIP_SCALE[type] * enlarge
  return (
    <g
      transform={`translate(${at.x} ${at.y}) rotate(${tilt}) scale(${scale})`}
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
      {onClick && hitRadius > 0 && <circle cy="-10" r={hitRadius / scale} fill="transparent" />}
      <ellipse cx="0" cy="2.6" rx="18" ry="2.6" fill={INK} opacity="0.22" stroke="none" />
      <g className={rocking ? 'map-ship-rock' : undefined}>
        <g style={flipStyle(facing)}>
          <ShipFigure type={type} look={PLAYER_LOOK} />
        </g>
      </g>
    </g>
  )
}
