import type { CSSProperties, ReactNode } from 'react'
import type { PortId } from '../data/ports.ts'
import { crowdOf, LANE_FEET, LANE_SCALE, type Kind, type Walker } from './quayCrowd.ts'

/**
 * Townsfolk walking along the quay of the port scene. Each walker is its own small picture over
 * the painted town, moved by a CSS transform, so the big picture is never redrawn while they walk.
 *
 * Sizes are in scene units (see portSceneSpots.ts). People are as tall as the figures already
 * painted on the quay: about 29 units from heel to hat, a little lower than the house doors.
 */

/** Every walker's own picture box: width and height in scene units, feet at the bottom centre. */
const BOX = { width: 28, height: 52 } as const
const BARROW_BOX = { width: 48, height: 52 } as const

export const QuayPeople = ({ portId }: { portId: PortId }) => (
  <div className="quay-people pointer-events-none absolute inset-0" aria-hidden="true">
    {crowdOf(portId).map((walker, index) => (
      <WalkerFigure key={index} walker={walker} />
    ))}
  </div>
)

const WalkerFigure = ({ walker }: { walker: Walker }) => {
  const box = walker.kind === 'barrow' ? BARROW_BOX : BOX
  const scale = LANE_SCALE[walker.lane]
  const style = {
    left: -box.width / 2,
    top: LANE_FEET[walker.lane] - box.height,
    width: box.width,
    height: box.height,
    '--walk-from': `${walker.from}px`,
    '--walk-to': `${walker.to}px`,
    '--walk-scale': scale,
    animationDuration: `${walker.seconds * 2}s`,
    animationDelay: `${-walker.phase * walker.seconds * 2}s`,
  } as CSSProperties
  return (
    <div className="quay-walker absolute" style={style}>
      <svg
        viewBox={`${-box.width / 2} ${-box.height} ${box.width} ${box.height}`}
        width={box.width}
        height={box.height}
        overflow="visible"
      >
        {FIGURES[walker.kind]}
      </svg>
    </div>
  )
}

const SKIN = '#c9a27a'
const DARK_SKIN = '#a27a52'
const INK = '#1e140c'
const LINEN = '#e8dcc0'

/** Two legs from the hips at y -12; they swing as the walker steps. */
const Legs = ({ color, shoe = INK }: { color: string; shoe?: string }) => (
  <>
    <g className="quay-leg">
      <path d="M-1.6 -12 V-1" stroke={color} strokeWidth="2.2" />
      <path d="M-2.6 -0.6 H0.6" stroke={shoe} strokeWidth="1.6" strokeLinecap="round" />
    </g>
    <g className="quay-leg quay-leg-late">
      <path d="M1.6 -12 V-1" stroke={color} strokeWidth="2.2" />
      <path d="M0.6 -0.6 H3.8" stroke={shoe} strokeWidth="1.6" strokeLinecap="round" />
    </g>
  </>
)

/** A long gown hides the legs; it sways a little instead. */
const Gown = ({ d, fill, children }: { d: string; fill: string; children?: ReactNode }) => (
  <g className="quay-sway">
    <path d={d} fill={fill} />
    {children}
  </g>
)

/** A head in profile, facing right: ear, eye and nose, so a walker reads as a person. */
const Head = ({ y = -25.6, skin = SKIN }: { y?: number; skin?: string }) => (
  <>
    <circle cx="0.4" cy={y} r="3.3" fill={skin} />
    <path d={`M3.4 ${y - 1.2} l1.3 1.6 l-1.1 0.4`} fill={skin} />
    <ellipse cx="-0.5" cy={y + 0.3} rx="0.7" ry="1" fill="#000" fillOpacity="0.18" />
    <circle cx="2.2" cy={y - 0.6} r="0.45" fill={INK} />
    <path d={`M1.4 ${y + 1.6} h1.4`} stroke="#7a3424" strokeWidth="0.45" strokeLinecap="round" />
  </>
)

/**
 * An arm from the shoulder at y -21. A walker's arm swings against the near
 * leg; `reach` instead holds it still towards a point (a pike, a load).
 */
const Arm = ({
  color,
  skin = SKIN,
  reach,
}: {
  color: string
  skin?: string
  reach?: { x: number; y: number }
}) => {
  const hand = reach ?? { x: 0.6, y: -13.2 }
  const sleeve = (
    <>
      <path
        d={`M0.2 -20.6 L${hand.x} ${hand.y}`}
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx={hand.x} cy={hand.y + (reach ? 0 : 0.4)} r="0.95" fill={skin} />
    </>
  )
  return reach ? sleeve : <g className="quay-leg quay-arm">{sleeve}</g>
}

const Ruff = ({ y = -22.4 }: { y?: number }) => (
  <ellipse cx="0" cy={y} rx="3.8" ry="1.3" fill={LINEN} stroke="#b8a888" strokeWidth="0.4" />
)

const Turban = ({ y = -27.6, big = false }: { y?: number; big?: boolean }) => (
  <>
    <ellipse cx="0.3" cy={y} rx={big ? 5.4 : 4.2} ry={big ? 3.6 : 2.6} fill="#ece3cf" />
    <path
      d={`M-3.4 ${y - 0.6} Q0.3 ${y + 1.4} 4 ${y - 0.6}`}
      stroke="#c9b896"
      strokeWidth="0.6"
      fill="none"
    />
  </>
)

/** All the people, drawn facing right with their feet at 0,0. */
const FIGURES: Record<Kind, ReactNode> = {
  noble: (
    <>
      <Legs color="#2a2018" />
      <path d="M-3.6 -12.5 Q0 -9 3.6 -12.5 L3 -15 H-3 Z" fill="#5a3a2a" />
      <path d="M-3.4 -21.5 H3.4 L3 -13 H-3 Z" fill="#2a2622" />
      <path d="M-3.2 -21.8 L-5.4 -11 H-2.6 Z" fill="#6b2a22" />
      <path d="M2.4 -15 L7.6 -1" stroke="#3a2616" strokeWidth="0.8" />
      <Ruff />
      <Arm color="#2a2622" />
      <Head />
      <path d="M-2.8 -28 H3.6 L3.2 -33 H-2.4 Z" fill={INK} />
      <ellipse cx="0.4" cy="-28.2" rx="5" ry="1.2" fill={INK} />
      <path d="M2.6 -32 Q6 -36 7 -31" stroke={LINEN} strokeWidth="1.2" fill="none" />
    </>
  ),
  lady: (
    <>
      <Gown d="M-2.8 -20 H2.8 L7 0 H-7 Z" fill="#6b2a22">
        <path d="M-1.6 -12 H1.6 L3 0 H-3 Z" fill="#c9a24a" opacity="0.8" />
      </Gown>
      <path d="M-2.6 -22 H2.6 L2.2 -18 H-2.2 Z" fill="#6b2a22" />
      <Ruff y={-22.6} />
      <Arm color="#6b2a22" />
      <Head y={-25.8} />
      <path d="M-3.6 -26 Q0.4 -31.6 4.2 -26 Q0.4 -28.4 -3.6 -26 Z" fill="#3a2616" />
      <path d="M-3.4 -27.4 Q0.4 -31 4 -27.4" stroke={LINEN} strokeWidth="1" fill="none" />
    </>
  ),
  priest: (
    <>
      <Gown d="M-3.2 -21.6 H3.2 L4.6 0 H-4.6 Z" fill="#221c1a" />
      <path d="M-1 -21.6 H1 V-20.4 H-1 Z" fill={LINEN} />
      <Arm color="#221c1a" />
      <Head y={-25} />
      <ellipse cx="0.4" cy="-27.8" rx="6.2" ry="1.3" fill={INK} />
      <ellipse cx="0.4" cy="-28.8" rx="3" ry="1.8" fill={INK} />
    </>
  ),
  monk: (
    <>
      <Gown d="M-3.4 -22 H3.4 L4.8 0 H-4.8 Z" fill="#6a4a2c" />
      <path d="M-3.4 -13 H3.4" stroke="#d8c39a" strokeWidth="0.9" />
      <path d="M-1 -13 L-1.6 -7" stroke="#d8c39a" strokeWidth="0.7" />
      <path d="M-4.2 -21 Q-3.6 -27 0.4 -27.4 L-0.4 -21 Z" fill="#5a3e24" />
      <Arm color="#6a4a2c" />
      <Head y={-25} />
      <path d="M-2.4 -27.6 Q0.4 -29.6 3.2 -27.6" stroke="#5a3e24" strokeWidth="1.4" fill="none" />
    </>
  ),
  merchant: (
    <>
      <Legs color="#3a2e24" />
      <Gown d="M-3.4 -21.6 H3.4 L4.4 -6 H-4.4 Z" fill="#3c2e26" />
      <path d="M-3.8 -21.8 H3.8 V-19.8 H-3.8 Z" fill="#8a6a4a" />
      <path d="M2.6 -17 H6.6 V-13 H2.6 Z" fill="#7a2a1e" />
      <Arm color="#3c2e26" reach={{ x: 4.2, y: -15.4 }} />
      <Head />
      <path d="M-3.4 -27.4 H4.2 V-29.6 H-3.4 Z" fill="#2a2018" />
    </>
  ),
  sailor: (
    <>
      <Legs color="#c9bfa4" shoe="#3a2616" />
      <path d="M-3.8 -14 H3.8 L4.2 -9 H-4.2 Z" fill="#d8ccb0" />
      <path d="M-3.2 -22 H3.2 L3.6 -13.6 H-3.6 Z" fill="#3a4a5a" />
      <Arm color="#3a4a5a" />
      <Head y={-25.4} />
      <path d="M-3 -27.4 Q0.4 -32 3.8 -27.4 Z" fill="#8a3a1e" />
      <path d="M-5.8 -24.6 Q-1 -27.8 3 -23.6 L-0.4 -19.4 Q-5 -19 -5.8 -24.6 Z" fill="#c9b08a" />
    </>
  ),
  soldier: (
    <>
      <Legs color="#7a5a2a" />
      <path d="M-3.4 -15 H3.4 L3.8 -10.6 H-3.8 Z" fill="#a0702a" />
      <path d="M-3.4 -22 H3.4 L3 -14.6 H-3 Z" fill="#8a3a1e" />
      <path d="M-1.6 -22 H1.6 L1.2 -15 H-1.2 Z" fill="#b8b4a8" />
      <Arm color="#8a3a1e" reach={{ x: 5.2, y: -16.4 }} />
      <Head y={-25.2} />
      <path
        d="M-4.6 -27 Q0.4 -26 5.4 -27 Q4 -29 3 -29.4 Q0.4 -33.4 -2.2 -29.4 Q-3.4 -29 -4.6 -27 Z"
        fill="#a8a8a0"
      />
      <path d="M5.2 2 V-44" stroke="#5a3e24" strokeWidth="0.9" />
      <path d="M5.2 -44 L6.4 -48 L5.2 -51 L4 -48 Z" fill="#b8b4a8" />
    </>
  ),
  porter: (
    <>
      <Legs color="#5a4a36" />
      <path d="M-3.2 -21.6 H3.2 L3.6 -11 H-3.6 Z" fill="#7a5a3a" />
      <Arm color="#7a5a3a" reach={{ x: -1.6, y: -28.4 }} />
      <Head y={-24.6} />
      <path d="M-2.8 -27 Q0.4 -29.6 3.4 -27 Z" fill="#5a4a36" />
      <g transform="rotate(-8 -1 -27)">
        <rect x="-7" y="-33" width="11" height="8" rx="2.4" fill="#8a5a32" />
        <path d="M-4.4 -33 V-25 M1.4 -33 V-25" stroke="#4a2e18" strokeWidth="0.8" />
      </g>
    </>
  ),
  barrow: (
    <>
      <g transform="translate(-9 0)">
        <Legs color="#5a4a36" />
        <path d="M-2.6 -21 Q2 -22 3.8 -14 L3.2 -11 H-3.4 Z" fill="#6b5a3e" />
        <circle cx="3" cy="-23.4" r="3.2" fill={SKIN} />
        <path d="M0 -25.4 Q3 -28 6 -25 Z" fill="#3a2e24" />
        <path d="M3 -16 L9 -9" stroke={SKIN} strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d="M0 -9 L20 -6" stroke="#5a3e24" strokeWidth="1.4" />
      <path d="M4 -13 H20 L18 -5 H6 Z" fill="#8a6a42" stroke="#4a2e18" strokeWidth="0.6" />
      <rect x="7" y="-20" width="7" height="7.4" rx="1.6" fill="#8a5a32" />
      <rect x="13.6" y="-18" width="5" height="5" fill="#b8955a" />
      <g className="quay-wheel">
        <circle cx="18" cy="-3.4" r="3.4" fill="none" stroke="#3a2616" strokeWidth="1.1" />
        <path d="M14.6 -3.4 H21.4 M18 -6.8 V0" stroke="#3a2616" strokeWidth="0.7" />
      </g>
    </>
  ),
  pasha: (
    <>
      <Gown d="M-3.6 -21.6 H3.6 L5.6 0 H-5.6 Z" fill="#6b2a22">
        <path d="M-1 -21.6 H1 L1.4 0 H-1.4 Z" fill="#c9a24a" opacity="0.7" />
      </Gown>
      <path d="M-4.2 -21.8 H4.2 L4 -18.6 H-4 Z" fill="#8a6a4a" />
      <Arm color="#6b2a22" skin={DARK_SKIN} />
      <Head y={-24.6} skin={DARK_SKIN} />
      <Turban y={-29} big />
    </>
  ),
  imam: (
    <>
      <Gown d="M-3.2 -21.6 H3.2 L4.6 0 H-4.6 Z" fill="#5f6a3a" />
      <path d="M-3.4 -21.6 H3.4 L2.6 -6 H-2.6 Z" fill="#e8dcc0" opacity="0.35" />
      <Arm color="#5f6a3a" skin={DARK_SKIN} />
      <Head y={-24.6} skin={DARK_SKIN} />
      <Turban y={-28.4} />
    </>
  ),
  janissary: (
    <>
      <Legs color="#8a3a1e" shoe="#c9a24a" />
      <Gown d="M-3.4 -21.6 H3.4 L4.4 -7 H-4.4 Z" fill="#2f4a5a" />
      <path d="M-3.6 -14 H3.6" stroke="#c9a24a" strokeWidth="1" />
      <Arm color="#2f4a5a" skin={DARK_SKIN} reach={{ x: 5.2, y: -17 }} />
      <Head y={-24.8} skin={DARK_SKIN} />
      <path d="M-2.8 -27 H3.6 L2.6 -33 Q-4 -36 -5.4 -30 L-2.8 -29 Z" fill="#ece3cf" />
      <path d="M5.2 2 V-36" stroke="#5a3e24" strokeWidth="0.9" />
      <path d="M5.2 -36 Q8 -40 5.4 -43 Q6.2 -39.6 4.6 -36 Z" fill="#b8b4a8" />
    </>
  ),
  turbanSailor: (
    <>
      <Legs color="#d8ccb0" shoe="#3a2616" />
      <path d="M-3.8 -14 H3.8 L4.6 -8 H-4.6 Z" fill="#d8ccb0" />
      <path d="M-3.2 -22 H3.2 L3.6 -13.6 H-3.6 Z" fill="#8a5a32" />
      <path d="M-3.6 -15 H3.6" stroke="#7a2a1e" strokeWidth="1.2" />
      <Arm color="#8a5a32" skin={DARK_SKIN} />
      <Head y={-25} skin={DARK_SKIN} />
      <Turban y={-28.2} />
    </>
  ),
  townswoman: (
    <>
      <Gown d="M-3 -21.6 H3 L5.6 0 H-5.6 Z" fill="#3c3a46" />
      <path d="M-3.8 -20.6 Q-4.4 -29.6 0.4 -30 Q5 -29.6 4.4 -21.6 Z" fill="#e8dcc0" />
      <circle cx="1" cy="-25.2" r="2.4" fill={DARK_SKIN} />
      <path d="M-4.6 -4 Q-6 -10 -3.6 -13 L-1 -12 Q-3 -9 -2.6 -4 Z" fill="#c9b08a" />
    </>
  ),
}
