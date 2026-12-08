import basemapUrl from '../../assets/basemap.webp'
import { COASTLINE_PATH } from '../../data/coastline.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'
import { MapAmbience } from './MapAmbience.tsx'
import { MAP_INK } from './palette.ts'
import { ShipMarker } from './ShipMarker.tsx'
import { CapitalMarkers, NatureLabels, StateLabels, StatesLayer } from './StatesLayer.tsx'
import { portLabel } from './labels.ts'
import { MapText } from './MapText.tsx'

const MAP_FONT = "Georgia, 'Times New Roman', serif"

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
    <NatureLabels />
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
      <MapText label={portLabel(portId)} bold={isSelected || isCurrent} clickable />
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
