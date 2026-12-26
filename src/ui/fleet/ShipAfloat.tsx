import { useId, type CSSProperties } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK, SHIP_SCALE, type ShipLook } from '../ships/shipLooks.ts'

/** Ships under hired captains fly the slate pennant, the player's own the red one. */
const FLEET_LOOK: ShipLook = { ...PLAYER_LOOK, pennant: '#3f5a66' }

type ShipAfloatProps = {
  type: ShipTypeId
  isOwn?: boolean
  /** Under way she throws up a wave at the bow. */
  isSailing?: boolean
  /** Sets ships rocking out of step with each other. */
  phase?: number
}

/** A ship on the water, rocking. Her size follows her type: a carrack towers over a hoy. */
export const ShipAfloat = ({ type, isOwn = false, isSailing = false, phase = 0 }: ShipAfloatProps) => {
  const water = useId()
  return (
    <svg
      viewBox="-29 -36 58 43"
      aria-hidden="true"
      className="afloat"
      style={{ '--phase': `${-phase * 1.3}s` } as CSSProperties}
    >
      {/* The water before the hull fades out to both sides into the sea she is set on. */}
      <radialGradient id={water} cx=".5" cy="0" r=".5">
        <stop offset=".6" stopColor="#4c6b78" />
        <stop offset="1" stopColor="#4c6b78" stopOpacity="0" />
      </radialGradient>
      <ellipse cx="0" cy="2.6" rx="25" ry="2.6" fill="#1d3038" opacity=".35" />
      <g className="afloat-ship">
        <g transform={`scale(${SHIP_SCALE[type]})`}>
          <ShipFigure type={type} look={isOwn ? PLAYER_LOOK : FLEET_LOOK} />
        </g>
      </g>
      <path
        d="M-29 2.2Q-25 .8-21 2.2T-13 2.2T-5 2.2T3 2.2T11 2.2T19 2.2T29 2V7H-29Z"
        fill={`url(#${water})`}
      />
      <path d="M-23 3.8H-9M-2 4.8H10M14 3.6H24" stroke="#c9d6d2" strokeWidth=".5" opacity=".7" />
      {isSailing && (
        <path
          d="M14 2.4Q18-.6 23 1.2Q20 1.2 19.5 3M-21 2.6Q-26 1-28 3"
          fill="none"
          stroke="#f3efdf"
          strokeWidth="1"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}
