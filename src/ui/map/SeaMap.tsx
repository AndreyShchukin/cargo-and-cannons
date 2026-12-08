import basemapUrl from '../../assets/basemap.webp'
import { COASTLINE_PATH } from '../../data/coastline.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'
import { MapAmbience } from './MapAmbience.tsx'
import { MAP_INK } from './palette.ts'
import { ShipMarker } from './ShipMarker.tsx'
import { CapitalMarkers, StateLabels, StatesLayer } from './StatesLayer.tsx'

const MAP_FONT = "Georgia, 'Times New Roman', serif"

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
  path: readonly MapPoint[] | undefined
  /** `rocking` lets the ship sway on its own (in port); at sea the caller animates it. */
  ship: { at: MapPoint; heading: number; rocking?: boolean }
  onSelectPort: (portId: PortId) => void
}

const pathPoints = (path: readonly MapPoint[]): string =>
  path.map(({ x, y }) => `${x},${y}`).join(' ')

export const SeaMap = ({
  currentPortId,
  selectedPortId,
  path,
  ship,
  onSelectPort,
}: SeaMapProps) => (
  <svg
    viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
    className="h-auto w-full rounded-sm shadow-lg shadow-black/40"
    role="img"
    aria-label="Карта морів Європи"
    fontFamily={MAP_FONT}
  >
    <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={MAP_INK.sea} />
    <image href={basemapUrl} width={MAP_WIDTH} height={MAP_HEIGHT} preserveAspectRatio="none" />
    <StatesLayer />
    <MapAmbience />
    <path
      d={COASTLINE_PATH}
      fill="none"
      stroke={MAP_INK.brown}
      strokeWidth="0.7"
      strokeLinejoin="round"
    />
    <StateLabels />
    <CapitalMarkers />
    {path && (
      <polyline
        points={pathPoints(path)}
        fill="none"
        stroke={MAP_INK.red}
        strokeWidth="1.6"
        strokeDasharray="5 4"
        className="map-route-flow"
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
    <ShipMarker at={ship.at} heading={ship.heading} rocking={ship.rocking ?? false} />
    <MapFrame />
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
      {isCurrent && (
        <circle
          className="map-port-pulse"
          cx={x}
          cy={y}
          r="5"
          fill="none"
          stroke={MAP_INK.gold}
          strokeWidth="1.5"
        />
      )}
      <circle
        cx={x}
        cy={y}
        r={isSelected ? 6 : 4.5}
        fill={isCurrent ? MAP_INK.gold : MAP_INK.paper}
        stroke={isSelected ? MAP_INK.red : MAP_INK.brown}
        strokeWidth={isSelected ? 2.5 : 1.5}
      />
      <text
        x={isLeft ? x - 10 : x + 10}
        y={y + 4}
        textAnchor={isLeft ? 'end' : 'start'}
        fontSize="13"
        fontWeight={isSelected || isCurrent ? 700 : 500}
        fill={MAP_INK.brown}
        stroke={MAP_INK.paper}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {PORTS[portId].name}
      </text>
    </g>
  )
}

/** Double ink border, as on a printed sheet. */
const MapFrame = () => (
  <g fill="none" stroke={MAP_INK.brown} pointerEvents="none">
    <rect x="3" y="3" width={MAP_WIDTH - 6} height={MAP_HEIGHT - 6} strokeWidth="2" />
    <rect x="8" y="8" width={MAP_WIDTH - 16} height={MAP_HEIGHT - 16} strokeWidth="0.6" />
  </g>
)
