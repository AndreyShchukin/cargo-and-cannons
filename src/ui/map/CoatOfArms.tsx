import type { ReactNode } from 'react'
import type { StateId } from '../../data/states.ts'
import { MAP_INK } from './palette.ts'

/** Heraldic shield outline, 20 × 24 units, top-left at (-10, -12). */
const SHIELD = 'M-10 -12 H10 V0 C10 7 5 10.5 0 12 C-5 10.5 -10 7 -10 0 Z'

const GOLD = '#d4a017'
const RED = '#b3261e'
const BLUE = '#1f4e8c'
const WHITE = '#f4ecd8'
const BLACK = '#2a1d12'
const GREEN = '#2f6b3a'
const ORANGE = '#e07b1f'

/** A small fleur-de-lis. */
const Lily = ({ x, y }: { x: number; y: number }) => (
  <path
    transform={`translate(${x} ${y})`}
    d="M0 -3.2 C1.2 -1.8 1.2 -0.6 0 0.6 C-1.2 -0.6 -1.2 -1.8 0 -3.2 Z M-0.4 0.4 C-1.8 -1.4 -3.2 -0.4 -2.2 1 M0.4 0.4 C1.8 -1.4 3.2 -0.4 2.2 1 M-2.2 1.2 H2.2"
    fill={GOLD}
    stroke={GOLD}
    strokeWidth="0.6"
  />
)

/** A plain heraldic beast, walking or rampant, as a silhouette. */
const Beast = ({ fill, transform }: { fill: string; transform: string }) => (
  <path
    transform={transform}
    d="M-4 2 L-3 -1 L-1 -2 L1 -2 L2 -4 L3.5 -3.6 L3 -2 L4 -1 L3 0 L2 0 L2 2.5 L1 2.5 L1 0.5 L-1.5 0.5 L-2 2.5 L-3 2.5 L-3 0.5 L-4.6 -1.5 Z"
    fill={fill}
  />
)

/** A spread eagle silhouette; `heads` 2 gives the imperial double-headed one. */
const Eagle = ({ fill, heads }: { fill: string; heads: 1 | 2 }) => (
  <g fill={fill}>
    <path d="M0 -3 L1.6 -1 L6.5 -3.5 L5 1 L1.8 1.6 L2.6 5.5 L0 3.8 L-2.6 5.5 L-1.8 1.6 L-5 1 L-6.5 -3.5 L-1.6 -1 Z" />
    {heads === 2 ? (
      <>
        <circle cx="-1.6" cy="-4.2" r="1.3" />
        <circle cx="1.6" cy="-4.2" r="1.3" />
      </>
    ) : (
      <circle cx="0" cy="-4.2" r="1.4" />
    )}
  </g>
)

const Crown = ({ x, y }: { x: number; y: number }) => (
  <path
    transform={`translate(${x} ${y})`}
    d="M-2.6 1.2 L-2.6 -1.4 L-1.3 0 L0 -1.8 L1.3 0 L2.6 -1.4 L2.6 1.2 Z"
    fill={GOLD}
  />
)

const CHARGES = {
  spain: (
    <>
      <rect x="-10" y="-12" width="10" height="12" fill={RED} />
      <rect x="0" y="0" width="10" height="12" fill={RED} />
      <path d="M-7.5 -3 V-8 H-6.5 V-9 H-5.5 V-8 H-4.5 V-9 H-3.5 V-8 H-2.5 V-3 Z" fill={GOLD} />
      <Beast fill="#6b2a6b" transform="translate(5 -6)" />
      <path d="M2.5 9 V4 H3.5 V3 H4.5 V4 H5.5 V3 H6.5 V4 H7.5 V9 Z" fill={GOLD} />
      <Beast fill="#6b2a6b" transform="translate(-5 6)" />
    </>
  ),
  france: (
    <>
      <path d={SHIELD} fill={BLUE} />
      <Lily x={-4.5} y={-5} />
      <Lily x={4.5} y={-5} />
      <Lily x={0} y={4} />
    </>
  ),
  england: (
    <>
      <path d={SHIELD} fill={RED} />
      <Beast fill={GOLD} transform="translate(0 -6.5) scale(1.1)" />
      <Beast fill={GOLD} transform="translate(0 -0.5) scale(1.1)" />
      <Beast fill={GOLD} transform="translate(0 5.5) scale(0.9)" />
    </>
  ),
  scotland: (
    <>
      <path d={SHIELD} fill={GOLD} />
      <Beast fill={RED} transform="translate(0 0) rotate(-35) scale(1.7)" />
    </>
  ),
  empire: (
    <>
      <path d={SHIELD} fill={GOLD} />
      <Eagle fill={BLACK} heads={2} />
    </>
  ),
  spanishNetherlands: (
    <>
      <path d={SHIELD} fill={WHITE} />
      <path d="M-8 -10 L8 8 M8 -10 L-8 8" stroke={RED} strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  dutchRepublic: (
    <>
      <path d={SHIELD} fill={WHITE} />
      <rect x="-10" y="-12" width="20" height="8" fill={ORANGE} />
      <rect x="-10" y="4" width="20" height="8" fill={BLUE} />
    </>
  ),
  poland: (
    <>
      <path d={SHIELD} fill={RED} />
      <Eagle fill={WHITE} heads={1} />
    </>
  ),
  ottoman: (
    <>
      <path d={SHIELD} fill={GREEN} />
      <circle cx="-0.5" cy="-1" r="5.5" fill={WHITE} />
      <circle cx="1.3" cy="-1.6" r="4.6" fill={GREEN} />
    </>
  ),
  venice: (
    <>
      <path d={SHIELD} fill={RED} />
      <Beast fill={GOLD} transform="translate(0 0) scale(1.6)" />
      <path d="M-1 -3 L-5 -8 L1 -4.5 Z" fill={GOLD} />
    </>
  ),
  papalStates: (
    <>
      <path d={SHIELD} fill={RED} />
      <path d="M-6 6 L6 -7 M6 6 L-6 -7" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="-6" cy="6" r="1.8" fill="none" stroke={GOLD} strokeWidth="1" />
      <circle cx="6" cy="6" r="1.8" fill="none" stroke={WHITE} strokeWidth="1" />
      <path d="M6 6 L-6 -7" stroke={WHITE} strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  genoa: (
    <>
      <path d={SHIELD} fill={WHITE} />
      <path d="M0 -12 V12 M-10 -2 H10" stroke={RED} strokeWidth="3.5" />
    </>
  ),
  denmark: (
    <>
      <path d={SHIELD} fill={RED} />
      <path d="M-3 -12 V12 M-10 -2 H10" stroke={WHITE} strokeWidth="2.8" />
    </>
  ),
  sweden: (
    <>
      <path d={SHIELD} fill={BLUE} />
      <Crown x={-4.5} y={-5.5} />
      <Crown x={4.5} y={-5.5} />
      <Crown x={0} y={3} />
    </>
  ),
  morocco: <path d={SHIELD} fill={RED} />,
} as const satisfies Record<StateId, ReactNode>

type CoatOfArmsProps = { stateId: StateId; x: number; y: number; size: number }

/**
 * Simplified arms of a state around 1600, drawn for this map. `size` is
 * the shield's height in map units; (x, y) is its centre.
 */
export const CoatOfArms = ({ stateId, x, y, size }: CoatOfArmsProps) => {
  const clipId = `arms-${stateId}`
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 24})`} pointerEvents="none">
      <clipPath id={clipId}>
        <path d={SHIELD} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <path d={SHIELD} fill={WHITE} />
        {CHARGES[stateId]}
      </g>
      <path d={SHIELD} fill="none" stroke={MAP_INK.brown} strokeWidth="1.2" />
    </g>
  )
}
