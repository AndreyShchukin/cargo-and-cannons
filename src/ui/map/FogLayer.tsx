import { memo, useMemo } from 'react'
import { SIGHT_RANGE } from '../../data/player.ts'
import { exploredCells, FOG_GRID, type FogMask } from '../../engine/fog.ts'
import { MAP_INK } from './palette.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'

type FogLayerProps = {
  explored: FogMask
  /** Where the ship is: the lookout always sees around it, between one day and the next. */
  sight: MapPoint | undefined
}

/** Map units per nautical mile, north to south (20 per degree, 60 miles per degree). */
const UNITS_PER_MILE = project({ lat: 0, lon: 0 }).y / 60 - project({ lat: 1, lon: 0 }).y / 60

/** How soft the edge of the fog is, in map units. */
const EDGE_SOFTNESS = 8

/** The seen cells as one path, merging runs of cells along each row. */
const exploredPath = (mask: FogMask): string => {
  const cells = exploredCells(mask)
  const { cols, rows, west, south, cellDegrees } = FOG_GRID
  const parts: string[] = []
  for (let row = 0; row < rows; row++) {
    let col = 0
    while (col < cols) {
      if (!cells[row * cols + col]) {
        col++
        continue
      }
      const start = col
      while (col < cols && cells[row * cols + col]) col++
      const topLeft = project({
        lat: south + (row + 1) * cellDegrees,
        lon: west + start * cellDegrees,
      })
      const bottomRight = project({ lat: south + row * cellDegrees, lon: west + col * cellDegrees })
      const x = topLeft.x.toFixed(1)
      const y = topLeft.y.toFixed(1)
      const w = (bottomRight.x - topLeft.x).toFixed(1)
      const h = (bottomRight.y - topLeft.y).toFixed(1)
      parts.push(`M${x} ${y}h${w}v${h}h-${w}z`)
    }
  }
  return parts.join('')
}

/** Faint diagonal hatching, as old charts shade unknown waters. */
const FogPattern = memo(() => (
  <pattern id="fog-hatch" width="6" height="6" patternUnits="userSpaceOnUse">
    <path d="M0 6 L6 0" stroke={MAP_INK.brown} strokeWidth="0.35" opacity="0.35" />
  </pattern>
))

/**
 * Parchment over everything the player has not seen yet. Ports and the
 * ship are drawn above it; coasts, borders and names below.
 */
export const FogLayer = ({ explored, sight }: FogLayerProps) => {
  const seen = useMemo(() => exploredPath(explored), [explored])
  return (
    <g pointerEvents="none">
      <defs>
        <FogPattern />
        <filter id="fog-soften" x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation={EDGE_SOFTNESS} />
        </filter>
        <mask
          id="fog-mask"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
        >
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="white" />
          <g filter="url(#fog-soften)" fill="black">
            <path d={seen} />
            {sight && <circle cx={sight.x} cy={sight.y} r={SIGHT_RANGE * UNITS_PER_MILE} />}
          </g>
        </mask>
      </defs>
      <g mask="url(#fog-mask)">
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={MAP_INK.paper} />
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#fog-hatch)" />
      </g>
    </g>
  )
}
