import type { ShipTypeId } from '../../data/ships.ts'
import type { MapPoint } from './projection.ts'
import { PICK_CURSOR } from './cursors.ts'
import { flipStyle, pose } from './shipPose.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK, SHIP_SCALE } from '../ships/shipLooks.ts'
import { shipSize } from '../ships/shipBuilds.ts'

type ShipMarkerProps = {
  type: ShipTypeId
  at: MapPoint
  /** Course in degrees clockwise from north. */
  heading: number
  /** Gently sways on the swell; on by default. */
  rocking?: boolean
  docked?: boolean
  /** Drawn this much bigger, so she still shows on the whole world. */
  scale?: number
  onClick?: (() => void) | undefined
  /** Reach of a tap around the ship, in map units; only when she can be clicked. */
  hitRadius?: number
}

/** Up close about a port picture in size, like the other ships, so she never hides the port. */
const SCALE = 0.5
/** The brass badge of a moored ship, about the size of the port picture beside it. */
const BADGE_SCALE = 0.65
const INK = '#2f1e0f'

/** Fits the whole ship, bowsprit to masthead, inside the brass badge and centres her there. */
const badgeFit = (type: ShipTypeId): string => {
  const { half, height } = shipSize(type)
  const fit = Math.min(28 / (2 * half + 12), 26 / height)
  return `translate(0 ${((height - 3) / 2) * fit}) scale(${fit})`
}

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
  docked = false,
  scale: enlarge = 1,
  onClick,
  hitRadius = 0,
}: ShipMarkerProps) => {
  const { facing, tilt } = pose(heading)
  // A moored ship is a brass badge beside the port, not a vessel sailing across land.
  // Only the badge is offset. At sea the hull follows the navigation point exactly.
  const scale = docked ? BADGE_SCALE * enlarge : SCALE * SHIP_SCALE[type] * enlarge
  const offsetX = docked ? facing * 16 * scale : 0
  const offsetY = docked ? -4 * scale : 0
  return (
    <g
      transform={`translate(${at.x + offsetX} ${at.y + offsetY}) rotate(${tilt}) scale(${scale})`}
      pointerEvents={onClick ? undefined : 'none'}
      style={onClick ? { cursor: PICK_CURSOR } : undefined}
      onClick={(event) => {
        if (!onClick) return
        event.stopPropagation()
        onClick()
      }}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(event) => {
        if (onClick && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          onClick()
        }
      }}
      role={onClick ? 'button' : undefined}
      aria-label={onClick ? 'Мій корабель' : undefined}
    >
      {onClick && hitRadius > 0 && <circle cy="-10" r={hitRadius / scale} fill="transparent" />}
      {docked ? (
        <>
          <circle cy="1" r="17.5" fill="#43230d" />
          <circle r="16.5" fill="#0d393e" stroke="#ffdf87" strokeWidth="1.7" />
          <circle r="14.6" fill="none" stroke="#c59447" strokeWidth="0.6" />
        </>
      ) : (
        <ellipse cy="2.6" rx="18" ry="2.6" fill={INK} opacity="0.22" />
      )}
      <g transform={docked ? badgeFit(type) : undefined}>
        <g className={rocking ? 'map-ship-rock' : undefined}>
          <g style={flipStyle(facing)}>
            <ShipFigure type={type} look={PLAYER_LOOK} />
          </g>
        </g>
      </g>
    </g>
  )
}
