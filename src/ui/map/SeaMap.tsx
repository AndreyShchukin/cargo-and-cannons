import basemapUrl from '../../assets/basemap.webp'
import { COASTLINE_PATH } from '../../data/coastline.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { useRef, type ReactNode } from 'react'
import { findRoute } from '../../engine/travel.ts'
import { screenFraction, viewBoxOf } from './mapView.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'
import { useMapView } from './useMapView.ts'
import { voyagePath } from './voyagePath.ts'
import { MapAmbience } from './MapAmbience.tsx'
import { Cartouche, CompassRose, Graticule, RhumbLines, ScaleBar } from './MapDecor.tsx'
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
  ship: { at: MapPoint; heading: number }
  onSelectPort: (portId: PortId) => void
  /** Port under the pointer; the map shows `renderTooltip` beside it. */
  hoveredPortId?: PortId | undefined
  onHoverPort?: (portId: PortId | undefined) => void
  renderTooltip?: (portId: PortId) => ReactNode
  onShipClick?: () => void
}

/** Every port-to-port voyage, drawn faintly so the player sees where ships can go. */
const ALL_ROUTE_PATHS = PORT_IDS.flatMap((from) =>
  PORT_IDS.filter((to) => from < to).map((to) => ({
    id: `${from}-${to}`,
    path: voyagePath(findRoute(from, to)),
  })),
)

const pathPoints = (path: readonly MapPoint[]): string =>
  path.map(({ x, y }) => `${x},${y}`).join(' ')

export const SeaMap = ({
  currentPortId,
  selectedPortId,
  path,
  ship,
  onSelectPort,
  hoveredPortId,
  onHoverPort,
  renderTooltip,
  onShipClick,
}: SeaMapProps) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const { view, isZoomed, zoomIn, zoomOut, reset, handlers } = useMapView(svgRef)
  const tooltipAt = hoveredPortId && screenFraction(view, project(PORT_POSITIONS[hoveredPortId]))

  return (
    <div className="relative overflow-hidden rounded-sm shadow-lg shadow-black/40">
      <svg
        ref={svgRef}
        viewBox={viewBoxOf(view)}
        className={`block h-auto w-full touch-none select-none ${isZoomed ? 'cursor-grab active:cursor-grabbing' : ''}`}
        role="img"
        aria-label="Карта морів Європи"
        fontFamily={MAP_FONT}
        {...handlers}
      >
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={MAP_INK.sea} />
        <image href={basemapUrl} width={MAP_WIDTH} height={MAP_HEIGHT} preserveAspectRatio="none" />
        <Graticule />
        <RhumbLines />
        <StatesLayer />
        <MapAmbience />
        <path
          d={COASTLINE_PATH}
          fill="none"
          stroke={MAP_INK.brown}
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <CompassRose />
        <ScaleBar />
        <Cartouche />
        <NatureLabels />
        <StateLabels />
        <CapitalMarkers />
        <g
          fill="none"
          stroke={MAP_INK.brown}
          strokeWidth="0.7"
          strokeDasharray="1 3"
          strokeLinecap="round"
          opacity="0.45"
          pointerEvents="none"
        >
          {ALL_ROUTE_PATHS.map(({ id, path: lane }) => (
            <polyline key={id} points={pathPoints(lane)} />
          ))}
        </g>
        {path && (
          <polyline
            points={pathPoints(path)}
            fill="none"
            stroke={MAP_INK.red}
            strokeWidth="1.6"
            strokeDasharray="5 4"
            className="map-route-flow"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}
        {PORT_IDS.map((portId) => (
          <PortMarker
            key={portId}
            portId={portId}
            isCurrent={portId === currentPortId}
            isSelected={portId === selectedPortId}
            onSelect={onSelectPort}
            onHover={onHoverPort}
          />
        ))}
        <ShipMarker at={ship.at} heading={ship.heading} onClick={onShipClick} />
        <MapFrame />
      </svg>
      <ZoomControls onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={reset} canReset={isZoomed} />
      {hoveredPortId && tooltipAt && renderTooltip && (
        <div
          className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 rounded border border-amber-900/40 bg-amber-50/95 px-3 py-2 text-sm text-stone-800 shadow-lg"
          style={{
            left: `${tooltipAt.x * 100}%`,
            top: `${tooltipAt.y * 100}%`,
            transform: `translate(-50%, ${tooltipAt.y > 0.55 ? 'calc(-100% - 14px)' : '14px'})`,
          }}
        >
          {renderTooltip(hoveredPortId)}
        </div>
      )}
    </div>
  )
}

type ZoomControlsProps = {
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  canReset: boolean
}

const CONTROL_STYLE =
  'flex h-8 w-8 items-center justify-center rounded border border-amber-900/50 bg-amber-50/90 text-lg leading-none text-stone-800 shadow hover:bg-amber-100 disabled:opacity-40'

const ZoomControls = ({ onZoomIn, onZoomOut, onReset, canReset }: ZoomControlsProps) => (
  <div className="absolute top-4 right-4 flex flex-col gap-1">
    <button type="button" onClick={onZoomIn} className={CONTROL_STYLE} aria-label="Наблизити">
      +
    </button>
    <button type="button" onClick={onZoomOut} className={CONTROL_STYLE} aria-label="Віддалити">
      −
    </button>
    <button
      type="button"
      onClick={onReset}
      disabled={!canReset}
      className={`${CONTROL_STYLE} text-sm`}
      aria-label="Уся карта"
      title="Уся карта"
    >
      ⤢
    </button>
  </div>
)

type PortMarkerProps = {
  portId: PortId
  isCurrent: boolean
  isSelected: boolean
  onSelect: (portId: PortId) => void
  onHover: ((portId: PortId | undefined) => void) | undefined
}

const PortMarker = ({ portId, isCurrent, isSelected, onSelect, onHover }: PortMarkerProps) => {
  const { x, y } = project(PORT_POSITIONS[portId])
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={PORTS[portId].name}
      aria-pressed={isSelected}
      className="cursor-pointer outline-none"
      onClick={() => onSelect(portId)}
      onPointerEnter={() => onHover?.(portId)}
      onPointerLeave={() => onHover?.(undefined)}
      onFocus={() => onHover?.(portId)}
      onBlur={() => onHover?.(undefined)}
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
