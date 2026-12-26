import { useId } from 'react'
import type { ShipTypeId } from '../../data/ships.ts'
import { BUILDS } from '../ships/shipBuilds.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK, SHIP_SCALE } from '../ships/shipLooks.ts'
import { STRAKES } from './dockRules.ts'

const INK = '#2a180c'

type DockedShipProps = {
  type: ShipTypeId
  /** Holed strakes, counted from the stern. */
  holes?: readonly number[]
  /** Mends the hole touched; the planking beside her offers the same to a keyboard. */
  onMend?: ((strake: number) => void) | undefined
  /** How much of her is built, 0 to 1; a finished ship when left out. */
  built?: number
}

/** Her hull takes most of the days; masts and sails go in at the last. */
const HULL_SHARE = 0.75
const FULL_HEIGHT = 36

const heightOf = (built: number, deck: number): number => {
  const hull = deck * 1.6
  return built < HULL_SHARE
    ? (hull * built) / HULL_SHARE
    : hull + ((FULL_HEIGHT - hull) * (built - HULL_SHARE)) / (1 - HULL_SHARE)
}

/** A ship on the stocks, out of the water: whole, holed or still being built. */
export const DockedShip = ({ type, holes = [], onMend, built = 1 }: DockedShipProps) => {
  const clip = useId()
  const { half, deck } = BUILDS[type]
  const scale = SHIP_SCALE[type]
  const top = -heightOf(built, deck * scale)
  const reach = half * scale
  return (
    <svg viewBox="-30 -38 60 48" aria-hidden="true" className="docked">
      <g stroke={INK} strokeWidth=".5" strokeLinejoin="round">
        {/* Her cradle and the shores that hold her upright. */}
        <path d={`M${-reach - 3} 7H${reach + 3}V9H${-reach - 3}Z`} fill="#8d5829" />
        {[-0.7, -0.25, 0.2, 0.62].map((at) => (
          <path key={at} d={`M${at * reach - 1.4} 1H${at * reach + 1.4}V7H${at * reach - 1.4}Z`} fill="#a8743e" />
        ))}
        <path
          d={`M${-reach * 0.8} -1L${-reach - 2} 7M${reach * 0.72} -1L${reach + 2.5} 7`}
          fill="none"
          stroke="#5b3a1a"
          strokeWidth="1.1"
        />
      </g>
      {built < 1 && (
        <g opacity=".22" style={{ filter: 'grayscale(1)' }}>
          <g transform={`scale(${scale})`}>
            <ShipFigure type={type} look={PLAYER_LOOK} />
          </g>
        </g>
      )}
      <clipPath id={clip}>
        <rect x="-32" y={top} width="64" height={-top + 6} />
      </clipPath>
      <g clipPath={built < 1 ? `url(#${clip})` : undefined} transform="translate(0 1)">
        <g transform={`scale(${scale})`}>
          <ShipFigure type={type} look={PLAYER_LOOK} />
          {holes.map((strake) => (
            <g
              key={strake}
              className={onMend && 'docked-hole'}
              onClick={onMend && (() => onMend(strake))}
              transform={`translate(${((strake + 0.5) / STRAKES - 0.5) * half * 1.45} ${-deck * (strake % 2 ? 0.28 : 0.55)})`}
            >
              <circle r="2.6" fill="transparent" />
              <path
                d="M-1.5 -.3L-.7 -1L0 -.6L.9 -1.100L1.5 0L.8 .8L-.2 .6L-1.1 1Z"
                fill="#120905"
                stroke="#c9965a"
                strokeWidth=".3"
              />
            </g>
          ))}
        </g>
      </g>
      {built < 1 && (
        <g fill="none" stroke="#7a5230" strokeWidth=".8">
          <path d={`M${-reach - 1} 8V-16M${-reach / 3} 8V-16M${reach / 3} 8V-16M${reach + 1} 8V-16`} />
          <path d={`M${-reach - 2} -6H${reach + 2}M${-reach - 2} -15H${reach + 2}`} strokeWidth="1.1" />
        </g>
      )}
    </svg>
  )
}
