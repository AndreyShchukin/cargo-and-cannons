import { useState } from 'react'
import { ISLAND_POSITION } from '../../data/island.ts'
import { ShipFigure } from '../ships/shipFigure.tsx'
import { NPC_LOOKS, SHIP_SCALE } from '../ships/shipLooks.ts'
import type { MapLabel } from './labels.ts'
import { MapText } from './MapText.tsx'
import { project, type MapPoint } from './projection.ts'

const CENTRE = project(ISLAND_POSITION)

const SCALE = 0.5 * SHIP_SCALE.pinnace

const labelAt = ({ x, y }: MapPoint): MapLabel => ({
  id: 'brig',
  kind: 'port',
  lines: ['Бриг дона Енріке'],
  at: { x, y: y + 13 },
  anchor: 'middle',
  fontSize: 11,
  letterSpacing: 0,
  italic: true,
  rotate: 0,
})

type BrigMarkerProps = { at: MapPoint; hitRadius: number }

/** Don Enrique's brig on her round of the island: she only watches, and cannot be attacked. */
export const BrigMarker = ({ at, hitRadius }: BrigMarkerProps) => {
  const [isNamed, setNamed] = useState(false)
  // She sails round clockwise: above the island to the east, below it to the west.
  const isEastward = at.y < CENTRE.y
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label="Бриг дона Енріке: стежить за островом"
      className="outline-none"
      onClick={(event) => {
        event.stopPropagation()
        setNamed(!isNamed)
      }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setNamed(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setNamed(false)}
      onFocus={() => setNamed(true)}
      onBlur={() => setNamed(false)}
    >
      <circle cx={at.x} cy={at.y} r={hitRadius} fill="transparent" />
      <g transform={`translate(${at.x} ${at.y}) scale(${isEastward ? SCALE : -SCALE} ${SCALE})`}>
        <ShipFigure type="pinnace" look={NPC_LOOKS.navy} />
      </g>
      {isNamed && <MapText label={labelAt(at)} />}
    </g>
  )
}
