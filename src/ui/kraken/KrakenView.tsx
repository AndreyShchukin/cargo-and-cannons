import type { ShipTypeId } from '../../data/ships.ts'
import type { KrakenEnd } from '../../engine/kraken.ts'
import { sceneScale } from '../map/seaScene.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { PLAYER_LOOK } from '../ships/shipLooks.ts'

const WIDTH = 320
const HEIGHT = 170
const HORIZON = 62
const WATERLINE = 98
const INK = '#2f1e0f'
const FOAM = '#dfe4d6'
const HIDE = '#7d4a34'
const HIDE_DARK = '#4a2a20'
const SUCKER = '#d9bd98'
const AMBER = '#d79a34'

type Limb = {
  x: number
  y: number
  /** Its length along the curve and its width at the root. */
  length: number
  width: number
  /** The way it sets out, and how far it bends and curls on the way; radians, 0 is straight up. */
  lean: number
  bend: number
  curl: number
}

type Joint = { x: number; y: number; dx: number; dy: number; half: number }

const JOINTS = 28

/** The limb's middle line with its half width, root to tip. */
const jointsOf = ({ x, y, length, width, lean, bend, curl }: Limb): Joint[] => {
  const joints: Joint[] = []
  let at = { x, y }
  for (let i = 0; i <= JOINTS; i++) {
    const t = i / JOINTS
    const turn = lean + bend * t + curl * t ** 4
    const [dx, dy] = [Math.sin(turn), -Math.cos(turn)]
    joints.push({ ...at, dx, dy, half: (width / 2) * (1 - t) ** 0.75 + 0.4 })
    at = { x: at.x + (dx * length) / JOINTS, y: at.y + (dy * length) / JOINTS }
  }
  return joints
}

const outlineOf = (joints: readonly Joint[]): string => {
  const side = (sign: 1 | -1) =>
    joints.map(
      ({ x, y, dx, dy, half }) =>
        `${(x - dy * half * sign).toFixed(1)} ${(y + dx * half * sign).toFixed(1)}`,
    )
  return `M${[...side(1), ...side(-1).reverse()].join(' L')} Z`
}

/** One arm of the beast, suckers along its inner side. */
const Tentacle = (limb: Limb) => {
  const joints = jointsOf(limb)
  const inner = limb.bend + limb.curl > 0 ? -1 : 1
  return (
    <g>
      <path
        d={outlineOf(joints)}
        fill={HIDE}
        stroke={INK}
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {joints
        .filter((_, i) => i > 1 && i < JOINTS - 3)
        .map(({ x, y, dx, dy, half }) => (
          <circle
            key={`${x}${y}`}
            cx={x - dy * half * 0.62 * inner}
            cy={y + dx * half * 0.62 * inner}
            r={half * 0.28}
            fill={SUCKER}
            stroke={HIDE_DARK}
            strokeWidth="0.3"
          />
        ))}
    </g>
  )
}

/** A single curled arm, for lists and links. */
export const KrakenCrest = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <Tentacle x={34} y={96} length={150} width={26} lean={-0.35} bend={1.1} curl={5} />
    <path
      d="M6 92 q8 -7 16 0 t16 0 t16 0 t16 0 t16 0"
      fill="none"
      stroke="#53666a"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
)

const crests = (y: number, step: number): string => {
  const parts: string[] = []
  for (let x = -80 + step; x < WIDTH + 80; x += 40) parts.push(`M${x} ${y} q5 -2.4 10 0 t10 0`)
  return parts.join(' ')
}

const Sea = ({ isDark }: { isDark: boolean }) => (
  <>
    <defs>
      <linearGradient id="kraken-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={isDark ? '#59625f' : '#93a19b'} />
        <stop offset="1" stopColor={isDark ? '#a59b7d' : '#e2d3a8'} />
      </linearGradient>
      <linearGradient id="kraken-sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={isDark ? '#4a5c5c' : '#7f958f'} />
        <stop offset="1" stopColor={isDark ? '#1a2528' : '#4c6263'} />
      </linearGradient>
      <radialGradient id="kraken-deep">
        <stop offset="0" stopColor="#0c1416" stopOpacity="0.95" />
        <stop offset="0.6" stopColor="#10191b" stopOpacity="0.7" />
        <stop offset="1" stopColor="#10191b" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width={WIDTH} height={HEIGHT} fill="url(#kraken-sky)" />
    <rect y={HORIZON} width={WIDTH} height={HEIGHT - HORIZON} fill="url(#kraken-sea)" />
    <g
      className="sea-swell"
      style={{ animationDuration: '8s' }}
      fill="none"
      stroke={FOAM}
      strokeWidth="0.8"
      strokeLinecap="round"
      opacity={isDark ? 0.3 : 0.55}
    >
      <path d={crests(72, 0)} />
      <path d={crests(82, 20)} />
    </g>
  </>
)

const Ship = ({ type, x, isBattered }: { type: ShipTypeId; x: number; isBattered: boolean }) => (
  <g transform={`translate(${x} ${WATERLINE}) scale(0.82) rotate(${isBattered ? -7 : 0})`}>
    <g className="sea-rock">
      <g transform={`scale(${sceneScale(type)})`}>
        <ShipFigure type={type} look={PLAYER_LOOK} halfMast={isBattered} />
      </g>
    </g>
  </g>
)

const WaterlineFoam = ({ x }: { x: number }) => (
  <path
    d={`M${x - 52} ${WATERLINE + 2} q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0`}
    fill="none"
    stroke={FOAM}
    strokeWidth="1.4"
    strokeLinecap="round"
    opacity="0.8"
  />
)

/** Fish breaking the surface, each with where it leaps and which way. */
const FISH = [
  [66, 92, -28],
  [88, 84, -8],
  [108, 104, 24],
  [212, 86, -20],
  [232, 100, 14],
  [254, 90, -30],
  [274, 108, 10],
  [46, 110, 16],
] as const

const Fish = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path
      d="M-5 0 Q-1 -3 4 -0.4 L7.5 -2.8 L6.6 0.4 L7.5 3 L4 0.6 Q-1 3 -5 0 Z"
      fill="#b9bfb4"
      stroke={INK}
      strokeWidth="0.5"
    />
    <circle cx="-2.8" cy="-0.4" r="0.5" fill={INK} />
  </g>
)

/** The day before: a shadow with two eyes under the keel, fish fleeing from it. */
const Omen = ({ shipType }: { shipType: ShipTypeId }) => (
  <>
    <Sea isDark />
    <ellipse cx="160" cy="136" rx="150" ry="42" fill="url(#kraken-deep)" />
    <g opacity="0.34">
      <Tentacle x={118} y={152} length={86} width={13} lean={-1.5} bend={0.9} curl={2.4} />
      <Tentacle x={202} y={152} length={86} width={13} lean={1.5} bend={-0.9} curl={-2.4} />
      <Tentacle x={132} y={160} length={72} width={11} lean={-1.9} bend={0.5} curl={2} />
      <Tentacle x={188} y={160} length={72} width={11} lean={1.9} bend={-0.5} curl={-2} />
    </g>
    {[140, 180].map((x) => (
      <g key={x} opacity="0.85">
        <ellipse cx={x} cy="140" rx="8" ry="4.4" fill={AMBER} opacity="0.55" />
        <ellipse cx={x} cy="140" rx="5.4" ry="3" fill="#efc468" />
        <ellipse cx={x} cy="140" rx="1.2" ry="2.8" fill="#0c1416" />
      </g>
    ))}
    <Ship type={shipType} x={160} isBattered={false} />
    <WaterlineFoam x={160} />
    {FISH.map(([x, y, turn]) => (
      <Fish key={x} x={x} y={y} turn={turn} />
    ))}
  </>
)

const Chest = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`} stroke={INK} strokeWidth="0.8">
    <path d="M-11 0 V-8 Q-11 -14 -5 -14 H5 Q11 -14 11 -8 V0 Z" fill="#8a5a2e" />
    <path d="M-11 -7 H11 M-6 -14 V0 M6 -14 V0" stroke="#c99a3b" strokeWidth="1.6" />
    <rect x="-2" y="-9" width="4" height="4.4" fill="#e6c273" />
  </g>
)

/** Won: the last arm slides under, and what the beast had swallowed comes up. */
const Slain = ({ shipType }: { shipType: ShipTypeId }) => (
  <>
    <Sea isDark={false} />
    <ellipse cx="236" cy="122" rx="84" ry="24" fill="#1a2528" opacity="0.4" />
    <Tentacle x={262} y={128} length={96} width={17} lean={-0.5} bend={-1.2} curl={-2.2} />
    <Tentacle x={296} y={118} length={52} width={12} lean={0.5} bend={0.9} curl={2.4} />
    <Ship type={shipType} x={106} isBattered={false} />
    <WaterlineFoam x={106} />
    <Chest x={186} y={132} turn={-9} />
    <Chest x={222} y={150} turn={12} />
    <Chest x={150} y={152} turn={5} />
    <path
      d="M168 134 q9 -4 18 0 t18 0 M204 152 q9 -4 18 0 t18 0 M132 154 q9 -4 18 0 t18 0 M240 130 q11 -4 22 0 t22 0"
      fill="none"
      stroke={FOAM}
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </>
)

/** Lost, or got away: the ship limps off; beaten, she leaves a mast and her cargo behind. */
const Limping = ({ shipType, isBeaten }: { shipType: ShipTypeId; isBeaten: boolean }) => (
  <>
    <Sea isDark />
    <ellipse cx="250" cy="128" rx="90" ry="28" fill="url(#kraken-deep)" />
    <Tentacle x={246} y={130} length={104} width={17} lean={-0.2} bend={0.7} curl={4} />
    <Tentacle x={284} y={122} length={74} width={14} lean={0.2} bend={-0.6} curl={-3.6} />
    <Ship type={shipType} x={100} isBattered={isBeaten} />
    <WaterlineFoam x={100} />
    {isBeaten && (
      <g stroke={INK} strokeWidth="0.8" strokeLinejoin="round">
        <path d="M150 132 Q170 120 196 126 L200 138 Q176 142 154 140 Z" fill="#e6d8b0" />
        <path d="M134 142 L214 124 L215 127 L135 146 Z" fill="#8a5a2e" />
        <path d="M134 142 l-6 0 l4 2 l-5 3 l8 -1" fill="#8a5a2e" />
        <path d="M206 148 q-2 5 0 10 h9 q2 -5 0 -10 Z M205 151 h11 M205 155 h11" fill="#8a5a2e" />
      </g>
    )}
    <path
      d="M228 132 q10 -4 20 0 t20 0 M268 124 q9 -4 18 0 t18 0"
      fill="none"
      stroke={FOAM}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </>
)

type KrakenViewProps = {
  shipType: ShipTypeId
  moment: 'omen' | KrakenEnd
  className?: string
}

/** The meeting with the Kraken as a wide picture with the player's own ship in it. */
export const KrakenView = ({ shipType, moment, className = '' }: KrakenViewProps) => (
  <svg
    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    className={`w-full rounded border border-amber-900/40 ${className}`}
    aria-hidden="true"
  >
    {moment === 'omen' ? (
      <Omen shipType={shipType} />
    ) : moment === 'slain' ? (
      <Slain shipType={shipType} />
    ) : (
      <Limping shipType={shipType} isBeaten={moment === 'beaten'} />
    )}
  </svg>
)
