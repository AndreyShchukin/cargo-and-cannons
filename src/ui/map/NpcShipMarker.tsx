import type { NpcKind } from '../../data/fleet.ts'
import { PICK_CURSOR } from './cursors.ts'
import { flipStyle, pose } from './shipPose.ts'
import type { MapPoint } from './projection.ts'

type NpcShipMarkerProps = {
  kind: NpcKind
  label: string
  at: MapPoint
  heading: number
  onHover: (isOver: boolean) => void
  onSelect: () => void
}

const INK = '#2f1e0f'

/** Muted old-map inks: walnut merchants, slate navies, tarred pirates. */
const LOOKS = {
  trader: { hull: '#7a5230', sail: '#efe3c4', pennant: '#5f6b33' },
  navy: { hull: '#4e3b28', sail: '#e9dcbc', pennant: '#3f5a66' },
  pirate: { hull: '#2f2a26', sail: '#7d6a52', pennant: '#1d1a17' },
} as const satisfies Record<NpcKind, { hull: string; sail: string; pennant: string }>

/** Smaller than the player's galleon, so the player's own ship always stands out. */
const SCALE = 0.5

type Look = (typeof LOOKS)[NpcKind]

/** A round-sterned fluyt: two square-rigged masts and a broad hull for cargo. */
const Fluyt = ({ hull, sail, pennant }: Look) => (
  <>
    <path d="M-3 -4 V-22 M7 -4 V-18 M11 -5 L18 -9" fill="none" strokeWidth="0.9" />
    <path d="M-8 -7 Q-3 -5.4 2 -7 L1.4 -13 Q-3 -11.6 -7.4 -13 Z" fill={sail} />
    <path d="M-6.6 -14 Q-3 -12.8 0.6 -14 L0 -20 Q-3 -19 -6 -20 Z" fill={sail} />
    <path d="M3 -7 Q7 -5.6 11 -7 L10.4 -12 Q7 -10.8 3.6 -12 Z" fill={sail} />
    <path d="M-3 -22 L-8 -21.3 L-3 -20.6 Z" fill={pennant} strokeWidth="0.3" />
    <path
      d="M-14 -8 L-10 -8 L-9 -4.5 L11 -4.5 L15 -6 L11.5 1.2 Q0 3 -11 1.2 L-14 -3 Z"
      fill={hull}
    />
  </>
)

/** A lateen-rigged xebec: low, narrow and fast, the Barbary corsairs' ship. */
const Xebec = ({ hull, sail, pennant }: Look) => (
  <>
    <path d="M-8 -3 V-14 M2 -3 V-19 M10 -3 V-13 M13 -3 L20 -7" fill="none" strokeWidth="0.9" />
    <path d="M-13 -5 L-3 -19 L-8 -4 Z" fill={sail} />
    <path d="M-5 -4 L8 -24 L2 -3.5 Z" fill={sail} />
    <path d="M6 -4 L15 -17 L10 -3.5 Z" fill={sail} />
    <path d="M8 -24 L3 -23.4 L8 -22.8 Z" fill={pennant} strokeWidth="0.3" />
    <path d="M-15 -4 L16 -4 L19 -5 L13 1 Q0 2.4 -12 1 Z" fill={hull} />
  </>
)

/** A warship: a high-castled galleon with a cross on her mainsail. */
const Warship = ({ hull, sail, pennant }: Look) => (
  <>
    <path d="M0 -4 V-26 M8 -4 V-21 M-9 -7 V-19 M12 -5 L20 -10" fill="none" strokeWidth="0.9" />
    <path d="M-8.6 -19 L-14 -8.5 L-8.6 -8.5 Z" fill={sail} />
    <path d="M-6 -8.5 Q0 -6.5 6 -8.5 L5 -16 Q0 -14.2 -5 -16 Z" fill={sail} />
    <path d="M-4.4 -17 Q0 -15.6 4.4 -17 L3.6 -23 Q0 -21.8 -3.6 -23 Z" fill={sail} />
    <path d="M3.6 -8 Q8 -6.4 12 -8 L11 -14 Q8 -12.6 4.6 -14 Z" fill={sail} />
    <path d="M0 -15 V-9 M-3 -12 H3" fill="none" stroke={pennant} strokeWidth="1.4" />
    <path d="M0 -26 L-6.5 -25 L0 -24 Z" fill={pennant} strokeWidth="0.3" />
    <path d="M8 -21 L3.5 -20.3 L8 -19.6 Z" fill={pennant} strokeWidth="0.3" />
    <path
      d="M-16 -11 L-10 -11 L-10 -7.5 L-8 -5 L8 -5 L8 -7 L12.5 -7 L16 -6.2 L12.6 1.2 Q0 3.2 -12.5 1.2 L-15 -3.5 Z"
      fill={hull}
    />
    <path d="M-14 -2.6 H13" fill="none" stroke="#c99a3b" strokeWidth="0.6" />
  </>
)

const HULLS = { trader: Fluyt, pirate: Xebec, navy: Warship } as const

/** Another ship on the map, drawn like the player's but smaller and in her own colours. */
export const NpcShipMarker = ({
  kind,
  label,
  at,
  heading,
  onHover,
  onSelect,
}: NpcShipMarkerProps) => {
  const { facing, tilt } = pose(heading)
  const Hull = HULLS[kind]
  return (
    <g
      transform={`translate(${at.x} ${at.y}) rotate(${tilt}) scale(${SCALE})`}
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
        <g
          style={flipStyle(facing)}
          stroke={INK}
          strokeWidth="0.75"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <Hull {...LOOKS[kind]} />
        </g>
      </g>
    </g>
  )
}
