import type { ReactNode } from 'react'
import { SOWING_BOARDS, type SowingId } from '../../data/raceAndSowing.ts'
import type { TavernGameId } from '../../data/tavernGames.ts'
import { MILL_LINES, millPlace } from '../../engine/games/mill.ts'
import { PATOLLI_RING, isMiddle, isToll, patolliSquare } from '../../engine/games/patolli.ts'
import { HOME, isCastle, pachisiSquare, RING } from '../../engine/games/pachisi.ts'
import { RIMAU_LINES, rimauPlace } from '../../engine/games/rimau.ts'
import { isCamp, TABLUT_SIZE, TABLUT_SQUARES, THRONE } from '../../engine/games/tablut.ts'

const INK = '#3a200e'
const WOOD = '#b88a55'
const PALE = '#ead8ae'
const DARK = '#5a2f1a'
const BRICK = '#9b3b28'
const OLIVE = '#4d6a2c'
const GOLD = '#d9a441'

type Place = { x: number; y: number }

const Board = ({ width = 22, height = 22, fill = WOOD }) => (
  <rect
    x={-width / 2}
    y={-height / 2}
    width={width}
    height={height}
    rx="1"
    fill={fill}
    stroke={INK}
    strokeWidth="0.8"
  />
)

const Man = ({ x, y, r = 1.5, fill = PALE }: Place & { r?: number; fill?: string }) => (
  <circle cx={x} cy={y} r={r} fill={fill} stroke={INK} strokeWidth="0.4" />
)

const Lines = ({ lines }: { lines: readonly (readonly Place[])[] }) => (
  <path
    d={lines.map((line) => `M${line.map(({ x, y }) => `${x} ${y}`).join('L')}`).join('')}
    fill="none"
    stroke={INK}
    strokeWidth="0.5"
  />
)

const Die = ({ x, y, pips, turn }: Place & { pips: readonly Place[]; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-4" y="-4" width="8" height="8" rx="1.2" fill={PALE} stroke={INK} strokeWidth="0.6" />
    {pips.map((pip) => (
      <circle key={`${pip.x} ${pip.y}`} cx={pip.x} cy={pip.y} r="0.85" fill={INK} />
    ))}
  </g>
)

const FIVE = [-2, 2].flatMap((x) => [-2, 2].map((y) => ({ x, y }))).concat({ x: 0, y: 0 })
const THREE = [-2, 0, 2].map((at) => ({ x: at, y: at }))
const TWO = [-2, 2].map((at) => ({ x: at, y: -at }))

const ALQUERQUE_LINES: readonly (readonly Place[])[] = [
  ...[-8, -4, 0, 4, 8].flatMap((at) => [
    [
      { x: at, y: -8 },
      { x: at, y: 8 },
    ],
    [
      { x: -8, y: at },
      { x: 8, y: at },
    ],
  ]),
  [
    { x: -8, y: -8 },
    { x: 8, y: 8 },
  ],
  [
    { x: 8, y: -8 },
    { x: -8, y: 8 },
  ],
  [
    { x: 0, y: -8 },
    { x: 8, y: 0 },
    { x: 0, y: 8 },
    { x: -8, y: 0 },
    { x: 0, y: -8 },
  ],
]

/** Rows of pits: two of them, or four at mpale, and a store at each end where there is one. */
const pitsOf = (id: SowingId): ReactNode => {
  const { pits } = SOWING_BOARDS[id]
  const rows = id === 'mpale' ? 4 : 2
  const cols = id === 'mpale' ? 8 : pits
  const hasStores = id === 'sungka'
  const step = (hasStores ? 15.5 : 20.5) / cols
  const high = rows * 2.9 + 1.6
  return (
    <>
      <rect
        x="-11.5"
        y={-high / 2}
        width="23"
        height={high}
        rx={hasStores ? high / 2 : 1.5}
        fill="#7a4a28"
        stroke={INK}
        strokeWidth="0.7"
      />
      {Array.from({ length: rows * cols }, (_, i) => {
        const x = ((i % cols) - (cols - 1) / 2) * step
        const y = (Math.floor(i / cols) - (rows - 1) / 2) * 2.9
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={Math.min(1.25, step * 0.44)} fill={INK} />
            <circle cx={x - 0.3} cy={y + 0.2} r="0.4" fill={PALE} />
            {i % 3 !== 0 && <circle cx={x + 0.4} cy={y - 0.2} r="0.4" fill={PALE} />}
          </g>
        )
      })}
      {hasStores && [-9.6, 9.6].map((x) => <circle key={x} cx={x} cy="0" r="1.5" fill={INK} />)}
    </>
  )
}

const DRAWN = {
  alquerque: () => (
    <>
      <Board />
      <Lines lines={ALQUERQUE_LINES} />
      {[-8, -4, 4, 8].map((x) => (
        <g key={x}>
          <Man x={x} y={-8} fill={DARK} />
          <Man x={x} y={8} />
        </g>
      ))}
      <Man x={0} y={-4} fill={DARK} />
      <Man x={0} y={4} />
    </>
  ),
  shoveGroat: () => (
    <>
      <Board width={15} height={23} />
      {[-8, -4.5, -1.5, 1.5, 4.5, 8].map((y) => (
        <path key={y} d={`M-7 ${y} H7`} stroke={INK} strokeWidth="0.5" />
      ))}
      <Man x={-3} y={-3} r={1.7} fill="#c9c4b4" />
      <Man x={3} y={0} r={1.7} fill="#c9c4b4" />
      <Man x={0.5} y={6.2} r={1.7} fill="#c9c4b4" />
    </>
  ),
  trouMadame: () => (
    <>
      <Board height={20} fill={OLIVE} />
      <rect x="-11" y="-10" width="22" height="7.5" fill="#7a4a28" stroke={INK} strokeWidth="0.7" />
      {[-8, -4, 0, 4, 8].map((x) => (
        <path key={x} d={`M${x - 1.4} -2.5 V-5 A1.4 1.6 0 0 1 ${x + 1.4} -5 V-2.5 Z`} fill={INK} />
      ))}
      <Man x={-4} y={2} />
      <Man x={3} y={4.5} />
      <Man x={0} y={0.4} fill={BRICK} />
    </>
  ),
  bikkelen: () => (
    <>
      <circle cx="3" cy="-6" r="3.4" fill={BRICK} stroke={INK} strokeWidth="0.7" />
      {[
        [-7, 1.5, 20],
        [1.5, 5, -30],
        [6.5, 3.5, 70],
        [-4, 7, 100],
      ].map(([x, y, turn]) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) rotate(${turn})`}
          d="M-3 -1.4 Q-1.8 -2.2 -1 -1 H1 Q1.8 -2.2 3 -1.4 Q3.6 0 3 1.4 Q1.8 2.2 1 1 H-1 Q-1.8 2.2 -3 1.4 Q-3.6 0 -3 -1.4 Z"
          fill={PALE}
          stroke={INK}
          strokeWidth="0.6"
        />
      ))}
    </>
  ),
  morra: () => (
    <g fill="#d9a878" stroke={INK} strokeWidth="0.7" strokeLinejoin="round">
      {[
        [-4.6, -9, -9],
        [-1.6, -10.5, -1],
        [1.5, -9.6, 7],
      ].map(([x, y, turn]) => (
        <rect
          key={x}
          x={x}
          y={y}
          width="2.7"
          height="11"
          rx="1.35"
          transform={`rotate(${turn} 0 2)`}
        />
      ))}
      <path d="M-5.4 0 H5.6 Q7 6 3.6 9.6 H-3.4 Q-6.6 6 -5.4 0 Z" />
      <path d="M-5.2 2.5 Q-1 1 2.2 4.6 Q0.5 6.8 -3.8 5.2" />
      <rect x="-4.4" y="9" width="9" height="2.6" fill={BRICK} />
    </g>
  ),
  zara: () => (
    <>
      <Die x={-5} y={3.5} turn={-12} pips={FIVE} />
      <Die x={5} y={4} turn={14} pips={THREE} />
      <Die x={0.5} y={-5.5} turn={4} pips={TWO} />
    </>
  ),
  sevens: () => (
    <>
      <circle r="11" fill={WOOD} stroke={INK} strokeWidth="0.8" />
      {Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2 - Math.PI / 2
        const at = { x: Math.cos(angle) * 8.2, y: Math.sin(angle) * 8.2 }
        return (
          <g key={i}>
            <circle cx={at.x} cy={at.y} r="2" fill={PALE} stroke={INK} strokeWidth="0.4" />
            {i % 3 === 0 && <Man {...at} r={1} fill={GOLD} />}
          </g>
        )
      })}
      <circle r="4" fill={BRICK} stroke={INK} strokeWidth="0.6" />
      <text y="2.1" textAnchor="middle" fontSize="6" fontWeight="bold" fill={PALE}>
        7
      </text>
    </>
  ),
  mill: () => {
    const at = (point: number): Place => {
      const { col, row } = millPlace(point)
      return { x: (col - 3) * 3, y: (row - 3) * 3 }
    }
    return (
      <>
        <Board />
        <Lines lines={MILL_LINES.map(([first, , last]) => [at(first), at(last)])} />
        {[0, 1, 2].map((point) => (
          <Man key={point} {...at(point)} />
        ))}
        {[10, 19, 23].map((point) => (
          <Man key={point} {...at(point)} fill={DARK} />
        ))}
      </>
    )
  },
  tablut: () => (
    <>
      <Board />
      {Array.from({ length: TABLUT_SQUARES }, (_, square) => {
        const x = ((square % TABLUT_SIZE) - 4) * 2.35
        const y = (Math.floor(square / TABLUT_SIZE) - 4) * 2.35
        const isGuard = [22, 31, 38, 39, 41, 42, 49, 58].includes(square)
        return (
          <g key={square}>
            <rect
              x={x - 1.17}
              y={y - 1.17}
              width="2.34"
              height="2.34"
              fill={isCamp(square) ? '#80583a' : '#c39a62'}
              stroke={INK}
              strokeWidth="0.2"
            />
            {isCamp(square) && <Man x={x} y={y} r={0.85} fill={DARK} />}
            {isGuard && <Man x={x} y={y} r={0.85} />}
            {square === THRONE && <Man x={x} y={y} r={1.15} fill={GOLD} />}
          </g>
        )
      })}
    </>
  ),
  trictrac: () => (
    <>
      <Board width={23} height={19} fill="#5d3a20" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = -9.8 + i * 1.66 + (i > 5 ? 1.3 : 0)
        const fill = i % 2 ? PALE : BRICK
        return (
          <g key={i} fill={fill}>
            <path d={`M${x - 0.8} -9 H${x + 0.8} L${x} -1.6 Z`} />
            <path d={`M${x - 0.8} 9 H${x + 0.8} L${x} 1.6 Z`} fill={i % 2 ? BRICK : PALE} />
          </g>
        )
      })}
      <path d="M0 -9.5 V9.5" stroke={INK} strokeWidth="1" />
      {[-7.8, -5.9, 5.9, 7.8].map((y) => (
        <Man key={y} x={y > 0 ? 9.8 : -9.8} y={y} r={0.95} fill={y > 0 ? PALE : DARK} />
      ))}
    </>
  ),
  pachisi: () => (
    <>
      {(['us', 'them'] as const).flatMap((side) =>
        Array.from({ length: HOME }, (_, step) => {
          if (side === 'them' && step < RING) return null
          const { x, z } = pachisiSquare(side, step)
          return (
            <rect
              key={`${side} ${step}`}
              x={x * 2.05 - 1}
              y={z * 2.05 - 1}
              width="2"
              height="2"
              fill={step >= RING ? BRICK : isCastle(step) ? GOLD : PALE}
              stroke={INK}
              strokeWidth="0.3"
            />
          )
        }),
      )}
      <rect x="-3" y="-3" width="6" height="6" fill={DARK} stroke={INK} strokeWidth="0.4" />
      <Man x={2.05} y={8.2} r={0.9} fill={BRICK} />
      <Man x={-2.05} y={-6.1} r={0.9} fill={DARK} />
    </>
  ),
  rimau: () => {
    const at = (point: number): Place => {
      const { col, row } = rimauPlace(point)
      return { x: col * 2.6, y: row * 2.5 }
    }
    return (
      <>
        <Board width={15} height={23} fill="#a5713f" />
        <Lines lines={RIMAU_LINES.map((line) => line.map(at))} />
        {[6, 7, 8, 11, 13, 16, 17, 18].map((point) => (
          <Man key={point} {...at(point)} r={1} />
        ))}
        {[2, 22].map((point) => {
          const { x, y } = at(point)
          return (
            <g key={point} transform={`translate(${x} ${y})`}>
              <path
                d="M-1.7 -1.9 L-0.7 -1.4 H0.7 L1.7 -1.9 V0.4 Q1.4 1.9 0 1.9 Q-1.4 1.9 -1.7 0.4 Z"
                fill="#c7802f"
                stroke={INK}
                strokeWidth="0.4"
              />
              <path
                d="M0 -1.4 V-0.5 M-1.6 0 H-0.9 M1.6 0 H0.9 M-0.5 0.9 H0.5"
                stroke={INK}
                strokeWidth="0.4"
              />
            </g>
          )
        })}
      </>
    )
  },
  karuta: () => (
    <>
      {([-16, 0, 16] as const).map((turn) => (
        <g key={turn} transform={`rotate(${turn} 0 14) translate(0 ${turn === 0 ? -1.5 : 0})`}>
          <rect
            x="-5"
            y="-8"
            width="10"
            height="15.5"
            rx="0.7"
            fill="#eee0bd"
            stroke={INK}
            strokeWidth="0.6"
          />
          {turn === 0 && (
            <>
              <path
                d="M2.6 5.6 Q-3.6 4.6 -1.4 1.4 T1 -2.6 Q1.6 -4.6 -0.6 -5"
                fill="none"
                stroke={INK}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M2.6 5.6 Q-3.6 4.6 -1.4 1.4 T1 -2.6 Q1.6 -4.6 -0.6 -5"
                fill="none"
                stroke={BRICK}
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path d="M-0.6 -5.6 L-1.4 -7 M0.5 -5.5 L0.7 -7" stroke={INK} strokeWidth="0.5" />
            </>
          )}
          {turn < 0 && (
            <circle cx="-3" cy="-5.8" r="1.2" fill={GOLD} stroke={INK} strokeWidth="0.3" />
          )}
          {turn > 0 && <path d="M2 -7 H4.2 Q4.2 -5 3.1 -4.8 Q2 -5 2 -7 Z" fill={OLIVE} />}
        </g>
      ))}
    </>
  ),
  patolli: () => (
    <>
      <Board fill="#b39a62" />
      <g transform="rotate(45)">
        {Array.from({ length: PATOLLI_RING }, (_, step) => {
          const { x, z } = patolliSquare('us', step)
          return (
            <g key={step} transform={`translate(${x * 2.4} ${z * 2.4})`}>
              <rect
                x="-1.2"
                y="-1.2"
                width="2.4"
                height="2.4"
                fill={isMiddle(step) ? BRICK : '#e6d6ab'}
                stroke={INK}
                strokeWidth="0.35"
              />
              {isToll(step) && <path d="M-1 -1 H1 L0 0 L1 1 H-1 L0 0 Z" fill={INK} />}
            </g>
          )
        })}
      </g>
      {[-8.4, 8.4].map((x) =>
        [-1.6, 0.4, 2.2].map((y) => (
          <ellipse key={`${x} ${y}`} cx={x + y / 3} cy={y} rx="0.95" ry="0.6" fill={DARK} />
        )),
      )}
    </>
  ),
  mangala: () => pitsOf('mangala'),
  oware: () => pitsOf('oware'),
  sungka: () => pitsOf('sungka'),
  mpale: () => pitsOf('mpale'),
} as const satisfies Record<TavernGameId, () => ReactNode>

/** A small drawing of the board or the things a tavern game is played with. */
export const GamePicture = ({ gameId, className }: { gameId: TavernGameId; className: string }) => (
  <svg viewBox="-12 -12 24 24" className={className} aria-hidden="true">
    {DRAWN[gameId]()}
  </svg>
)
