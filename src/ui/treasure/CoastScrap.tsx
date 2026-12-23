import { useId, useMemo } from 'react'
import { COAST_CELL, COAST_CELLS } from '../../data/coastline.ts'
import { SCRAP_MILES } from '../../data/treasure.ts'
import { createRng } from '../../engine/rng.ts'
import { cellAt, isOnGrid, isWaterCell, seaGrid, worldSeaGrid } from '../../engine/seaGrid.ts'
import type { TreasureMap } from '../../engine/treasure.ts'
import { project, unitsPerMileAt, unproject } from '../map/projection.ts'

/** The scrap is drawn on a square this wide; the coast is scaled to it. */
const SIDE = 400
const INK = '#4a2f17'
const LATTICE = 11

type Mark = { x: number; y: number; isLand: boolean }

/** The real coast around the cross, and marks telling land from water, in scrap units. */
const surveyOf = (map: TreasureMap) => {
  const centre = project(map.offing)
  const half = SCRAP_MILES * unitsPerMileAt(centre)
  const west = centre.x - half
  const north = centre.y - half
  const scale = SIDE / (2 * half)
  const lines = COAST_CELLS.filter(
    ({ col, row }) =>
      (col + 1) * COAST_CELL > west &&
      col * COAST_CELL < west + 2 * half &&
      (row + 1) * COAST_CELL > north &&
      row * COAST_CELL < north + 2 * half,
  ).map(({ d }) => d)
  const grid = isOnGrid(seaGrid(), map.offing) ? seaGrid() : worldSeaGrid()
  const rng = createRng(map.seed)
  const marks: Mark[] = []
  for (let row = 0; row < LATTICE; row++) {
    for (let col = 0; col < LATTICE; col++) {
      const x = ((col + 0.5 + (rng() - 0.5) * 0.5) / LATTICE) * SIDE
      const y = ((row + 0.5 + (rng() - 0.5) * 0.5) / LATTICE) * SIDE
      const cell = cellAt(grid, unproject({ x: west + x / scale, y: north + y / scale }))
      if (cell !== undefined) marks.push({ x, y, isLand: !isWaterCell(grid, cell) })
    }
  }
  const cross = project(map.cross)
  return {
    lines,
    marks,
    transform: `scale(${scale}) translate(${-west} ${-north})`,
    cross: { x: (cross.x - west) * scale, y: (cross.y - north) * scale },
  }
}

/** A sheet torn on every side, the same way each time for one map. */
const tornEdge = (seed: number): string => {
  const rng = createRng(seed + 5)
  const points: string[] = []
  const steps = 18
  const jag = () => 4 + rng() * 13
  for (let i = 0; i < steps; i++) points.push(`${(i / steps) * SIDE},${jag()}`)
  for (let i = 0; i < steps; i++) points.push(`${SIDE - jag()},${(i / steps) * SIDE}`)
  for (let i = steps; i > 0; i--) points.push(`${(i / steps) * SIDE},${SIDE - jag()}`)
  for (let i = steps; i > 0; i--) points.push(`${jag()},${(i / steps) * SIDE}`)
  return points.join(' ')
}

/** The treasure map itself: a scrap of coast with no names on it, and a cross. */
export const CoastScrap = ({ map, className = '' }: { map: TreasureMap; className?: string }) => {
  const { lines, marks, transform, cross } = useMemo(() => surveyOf(map), [map])
  const id = useId()
  const sheet = useMemo(() => tornEdge(map.seed), [map.seed])
  return (
    <svg
      viewBox={`0 0 ${SIDE} ${SIDE}`}
      role="img"
      aria-label="Клапоть мапи: обрис берега без назв і хрест на ньому"
      className={className}
      style={{ filter: 'drop-shadow(0 3px 5px rgb(40 22 8 / 0.5))' }}
    >
      <defs>
        <clipPath id={`sheet${id}`}>
          <polygon points={sheet} />
        </clipPath>
        <radialGradient id={`age${id}`} cx="50%" cy="48%" r="70%">
          <stop offset="0.45" stopColor="#8a5a22" stopOpacity="0" />
          <stop offset="1" stopColor="#6b3f14" stopOpacity="0.6" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#sheet${id})`}>
        <rect width={SIDE} height={SIDE} fill="#e4cb94" />
        {marks.map(({ x, y, isLand }, i) =>
          isLand ? (
            <circle key={i} cx={x} cy={y} r="24" fill="#c39a58" opacity="0.28" />
          ) : (
            <path
              key={i}
              d={`M${x - 9} ${y} q4.5 -5 9 0 q4.5 5 9 0`}
              fill="none"
              stroke="#5b6f70"
              strokeWidth="1.3"
              opacity="0.45"
            />
          ),
        )}
        <g fill="none" stroke={INK} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
          {marks
            .filter(({ isLand }, i) => isLand && i % 2 === 0)
            .map(({ x, y }) => (
              <path
                key={`${x}`}
                d={`M${x - 9} ${y + 5} L${x - 2} ${y - 7} L${x + 3} ${y + 1} L${x + 6} ${y - 3} L${x + 11} ${y + 5} M${x - 2} ${y - 7} L${x} ${y + 3}`}
                opacity="0.5"
              />
            ))}
        </g>
        <g transform={transform} fill="none" stroke={INK} strokeLinejoin="round">
          {lines.map((d) => (
            <g key={d.slice(0, 40)}>
              <path d={d} strokeWidth="7" opacity="0.16" vectorEffect="non-scaling-stroke" />
              <path d={d} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </g>
        <Rose />
        <g transform={`translate(${cross.x} ${cross.y}) rotate(8)`} strokeLinecap="round">
          <path
            d="M-13 -13 L13 13 M13 -14 L-13 13"
            stroke="#f0dcae"
            strokeWidth="10"
            opacity="0.7"
          />
          <path d="M-13 -13 L13 13 M13 -14 L-13 13" stroke="#8a3a1e" strokeWidth="5.5" />
        </g>
        <path
          d={`M0 ${SIDE / 2 - 3} H${SIDE} M${SIDE / 2 + 5} 0 V${SIDE}`}
          stroke="#6b3f14"
          opacity="0.2"
          strokeWidth="2"
        />
        <path
          d={`M0 ${SIDE / 2 - 1} H${SIDE} M${SIDE / 2 + 7} 0 V${SIDE}`}
          stroke="#fff3d0"
          opacity="0.35"
          strokeWidth="1.5"
        />
        <rect width={SIDE} height={SIDE} fill={`url(#age${id})`} />
      </g>
      <polygon points={sheet} fill="none" stroke="#5a3614" strokeWidth="2" />
    </svg>
  )
}

const Rose = () => (
  <g transform="translate(352 54)" stroke={INK} strokeWidth="1" opacity="0.8">
    <circle r="17" fill="none" />
    <path d="M0 -27 L4.5 0 L0 27 L-4.5 0 Z" fill="#e4cb94" />
    <path d="M0 -27 L4.5 0 H-4.5 Z" fill={INK} />
    <path d="M-22 0 L0 -3.5 L22 0 L0 3.5 Z" fill="#c39a58" />
  </g>
)
