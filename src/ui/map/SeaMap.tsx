import { COASTLINE_PATH } from '../../data/coastline.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import type { Route } from '../../engine/travel.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'
import { ShipMarker } from './ShipMarker.tsx'

const SEA_COLOR = '#17324d'
const LAND_COLOR = '#7d6f4f'
const COAST_COLOR = '#a8956a'

/** Where each port's name sits relative to its marker, so labels don't overlap the coast. */
const LABEL_SIDE = {
  lisbon: 'right',
  antwerp: 'right',
  genoa: 'right',
  gdansk: 'right',
  madeira: 'right',
  alexandria: 'left',
} as const satisfies Record<PortId, 'left' | 'right'>

type SeaMapProps = {
  currentPortId: PortId
  selectedPortId: PortId | undefined
  route: Route | undefined
  ship: { at: MapPoint; heading: number }
  onSelectPort: (portId: PortId) => void
}

const routePoints = (route: Route): string =>
  route.points
    .map(project)
    .map(({ x, y }) => `${x},${y}`)
    .join(' ')

export const SeaMap = ({ currentPortId, selectedPortId, route, ship, onSelectPort }: SeaMapProps) => (
  <svg
    viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
    className="h-auto w-full rounded border border-slate-700"
    role="img"
    aria-label="Карта морів Європи"
  >
    <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={SEA_COLOR} />
    <path d={COASTLINE_PATH} fill={LAND_COLOR} stroke={COAST_COLOR} strokeWidth="0.6" />
    {route && (
      <polyline
        points={routePoints(route)}
        fill="none"
        stroke="#fcd34d"
        strokeWidth="1.6"
        strokeDasharray="5 4"
        strokeLinejoin="round"
      />
    )}
    {PORT_IDS.map((portId) => (
      <PortMarker
        key={portId}
        portId={portId}
        isCurrent={portId === currentPortId}
        isSelected={portId === selectedPortId}
        onSelect={onSelectPort}
      />
    ))}
    <ShipMarker at={ship.at} heading={ship.heading} />
  </svg>
)

type PortMarkerProps = {
  portId: PortId
  isCurrent: boolean
  isSelected: boolean
  onSelect: (portId: PortId) => void
}

const PortMarker = ({ portId, isCurrent, isSelected, onSelect }: PortMarkerProps) => {
  const { x, y } = project(PORT_POSITIONS[portId])
  const isLeft = LABEL_SIDE[portId] === 'left'
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={PORTS[portId].name}
      aria-pressed={isSelected}
      className="cursor-pointer outline-none"
      onClick={() => onSelect(portId)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onSelect(portId)
      }}
    >
      <circle cx={x} cy={y} r="14" fill="transparent" />
      <circle
        cx={x}
        cy={y}
        r={isSelected ? 6 : 4.5}
        fill={isCurrent ? '#fbbf24' : '#f5ecd7'}
        stroke={isSelected ? '#fcd34d' : '#1e293b'}
        strokeWidth={isSelected ? 2.5 : 1.5}
      />
      <text
        x={isLeft ? x - 10 : x + 10}
        y={y + 4}
        textAnchor={isLeft ? 'end' : 'start'}
        fontSize="13"
        fontWeight={isSelected || isCurrent ? 700 : 500}
        fill="#f8fafc"
        stroke={SEA_COLOR}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {PORTS[portId].name}
      </text>
    </g>
  )
}
