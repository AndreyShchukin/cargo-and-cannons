import basemapUrl from '../../assets/basemap.webp'
import { COASTLINE_PATH } from '../../data/coastline.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import {
  memo,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { screenFraction, viewBoxOf } from './mapView.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, unproject, type MapPoint } from './projection.ts'
import { WAVE_SPOTS } from './seaDecor.ts'
import { useMapView } from './useMapView.ts'
import { MapAmbience } from './MapAmbience.tsx'
import { Cartouche, CompassRose, Graticule, RhumbLines, ScaleBar } from './MapDecor.tsx'
import { MAP_INK } from './palette.ts'
import { ShipMarker } from './ShipMarker.tsx'
import { CapitalMarkers, NatureLabels, StateLabels, StatesLayer } from './StatesLayer.tsx'
import { portLabel } from './labels.ts'
import { MapText } from './MapText.tsx'
import { FogLayer, SIGHT_STEP } from './FogLayer.tsx'
import { MapTooltip } from './MapTooltip.tsx'
import type { Spot } from './tooltipPlacement.ts'
import { MAP_CURSOR, PICK_CURSOR } from './cursors.ts'
import { exploredCells, isExploredCell, type FogMask } from '../../engine/fog.ts'
import type { NpcId } from '../../data/fleet.ts'
import type { ShipTypeId } from '../../data/ships.ts'
import type { NpcSighting } from './fleetView.ts'
import { NpcShipMarker } from './NpcShipMarker.tsx'

/** Half a fingertip, in screen pixels: a tap this close to a port or ship hits it. */
const TOUCH_RADIUS = 22

/** The smallest reach of a port or ship, in map units, as with a mouse up close. */
const MIN_HIT_UNITS = 14

const MAP_FONT = "Georgia, 'Times New Roman', serif"

type SeaMapProps = {
  /** The port the ship lies in; undefined at sea. */
  currentPortId: PortId | undefined
  selectedPortId: PortId | undefined
  path: readonly MapPoint[] | undefined
  ship: { at: MapPoint; heading: number; type: ShipTypeId }
  onSelectPort: (portId: PortId) => void
  /** A click on the map away from ports and the ship, in map units. */
  onSeaClick?: (point: MapPoint) => void
  /** A cross on the map: a destination at sea. */
  mark?: MapPoint | undefined
  /** What the player has seen; the rest of the map is under fog. Omitted, there is no fog. */
  explored?: FogMask | undefined
  /** Port under the pointer; the map shows `renderTooltip` beside it. */
  hoveredPortId?: PortId | undefined
  onHoverPort?: (portId: PortId | undefined) => void
  renderTooltip?: (portId: PortId) => ReactNode
  onShipClick?: () => void
  /** Ports where the player owns a workshop; their markers get a small house. */
  workshopPortIds?: readonly PortId[]
  /** Other ships in sight. */
  npcs?: readonly NpcSighting[]
  npcLabel?: (id: NpcId) => string
  renderNpcTooltip?: (id: NpcId) => ReactNode
  /** Clicking another ship: offer to give chase. */
  onPickNpc?: (id: NpcId) => void
  /** Where warships and pirates fought at the end of the day, in sight of the player. */
  battles?: readonly MapPoint[]
  /** Hidden under the port: every animation on the map holds still. */
  isStill?: boolean
}

/** Wave marks only in waters the player has seen; with no fog, all of them. */
const visibleWaves = (cells: Uint8Array | undefined): readonly MapPoint[] => {
  if (cells === undefined) return WAVE_SPOTS
  return WAVE_SPOTS.filter((spot) => isExploredCell(cells, unproject(spot)))
}

const pathPoints = (path: readonly MapPoint[]): string =>
  path.map(({ x, y }) => `${x},${y}`).join(' ')

export const SeaMap = ({
  currentPortId,
  selectedPortId,
  path,
  ship,
  onSelectPort,
  onSeaClick,
  mark,
  explored,
  hoveredPortId,
  onHoverPort,
  renderTooltip,
  onShipClick,
  workshopPortIds = [],
  npcs = [],
  npcLabel = (id) => id,
  renderNpcTooltip,
  onPickNpc,
  battles = [],
  isStill = false,
}: SeaMapProps) => {
  /** The other ship under the pointer, or tapped on a touch screen. */
  const [shownNpcId, setShownNpcId] = useState<NpcId | undefined>(undefined)
  const shownNpc = hoveredPortId ? undefined : npcs.find(({ id }) => id === shownNpcId)
  const svgRef = useRef<SVGSVGElement>(null)
  const { view, isZoomed, zoomIn, zoomOut, reset, handlers, unitsPerPixel } = useMapView(
    svgRef,
    ship.at,
  )
  /** How far around a port or ship a tap still hits it: a fingertip's size at any zoom. */
  const hitRadius = Math.max(MIN_HIT_UNITS, TOUCH_RADIUS * unitsPerPixel)
  const tooltipAt = hoveredPortId && screenFraction(view, project(PORT_POSITIONS[hoveredPortId]))
  const npcTooltipAt = shownNpc && screenFraction(view, shownNpc.at)
  const sightX = Math.round(ship.at.x / SIGHT_STEP) * SIGHT_STEP
  const sightY = Math.round(ship.at.y / SIGHT_STEP) * SIGHT_STEP
  const sight = useMemo(() => ({ x: sightX, y: sightY }), [sightX, sightY])
  const cells = useMemo(
    () => (explored !== undefined ? exploredCells(explored) : undefined),
    [explored],
  )
  const waves = useMemo(() => visibleWaves(cells), [cells])
  /** The mouse over the map, in pixels; kept without re-rendering the chart. */
  const pointer = useRef<Spot | undefined>(undefined)

  const notePointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    pointer.current =
      event.pointerType === 'mouse'
        ? { x: event.clientX - box.left, y: event.clientY - box.top }
        : undefined
  }

  const clickOnMap = (event: MouseEvent<SVGSVGElement>) => {
    const box = svgRef.current?.getBoundingClientRect()
    if (shownNpcId) setShownNpcId(undefined)
    // On a touch screen a tapped port keeps its note open; the next tap elsewhere only closes it.
    if (hoveredPortId && !pointer.current) {
      onHoverPort?.(undefined)
      return
    }
    if (!onSeaClick || !box) return
    onSeaClick({
      x: view.x + ((event.clientX - box.left) / box.width) * view.width,
      y: view.y + ((event.clientY - box.top) / box.height) * view.height,
    })
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#3a2a1c] ${isStill ? 'map-still' : ''}`}
      onPointerMove={notePointer}
      onPointerDown={notePointer}
      onPointerLeave={() => (pointer.current = undefined)}
    >
      <StaticChart viewBox={viewBoxOf(view)} explored={explored} sight={sight} />
      <svg
        ref={svgRef}
        viewBox={viewBoxOf(view)}
        className="absolute inset-0 block h-full w-full touch-none select-none"
        style={{ cursor: MAP_CURSOR, willChange: 'transform' }}
        role="img"
        aria-label="Карта морів Європи"
        fontFamily={MAP_FONT}
        {...handlers}
        onClick={clickOnMap}
      >
        <defs>
          <clipPath id={LIVE_CLIP}>
            <rect width={MAP_WIDTH} height={MAP_HEIGHT} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${LIVE_CLIP})`}>
          <MapAmbience waves={waves} />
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
          {mark && <DestinationMark at={mark} />}
          {/* other ships under the ports, so a tap near a port always reaches the port */}
          {npcs.map(({ id, kind, type, at, heading }) => (
            <NpcShipMarker
              key={id}
              kind={kind}
              type={type}
              label={npcLabel(id)}
              at={at}
              heading={heading}
              hitRadius={hitRadius}
              onHover={(isOver) =>
                setShownNpcId((shown) => (isOver ? id : shown === id ? undefined : shown))
              }
              onSelect={() => {
                setShownNpcId(undefined)
                onPickNpc?.(id)
              }}
            />
          ))}
          {PORT_IDS.map((portId) => (
            <PortMarker
              key={portId}
              portId={portId}
              isCurrent={portId === currentPortId}
              isSelected={portId === selectedPortId}
              hasWorkshop={workshopPortIds.includes(portId)}
              isRumour={cells !== undefined && !isExploredCell(cells, PORT_POSITIONS[portId])}
              onSelect={onSelectPort}
              onHover={onHoverPort}
              hitRadius={hitRadius}
            />
          ))}
          {battles.map((at) => (
            <BattleSmoke key={`${at.x},${at.y}`} at={at} />
          ))}
          <ShipMarker
            type={ship.type}
            at={ship.at}
            heading={ship.heading}
            onClick={onShipClick}
            hitRadius={currentPortId ? 0 : hitRadius}
          />
          <MapFrame />
        </g>
      </svg>
      <ZoomControls onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={reset} canReset={isZoomed} />
      {hoveredPortId && tooltipAt && renderTooltip && (
        <MapTooltip key={hoveredPortId} at={tooltipAt} pointer={pointer}>
          {renderTooltip(hoveredPortId)}
        </MapTooltip>
      )}
      {shownNpc && npcTooltipAt && renderNpcTooltip && (
        <MapTooltip key={shownNpc.id} at={npcTooltipAt} pointer={pointer}>
          {renderNpcTooltip(shownNpc.id)}
        </MapTooltip>
      )}
    </div>
  )
}

const SHEET_CLIP = 'map-sheet'
const LIVE_CLIP = 'map-live'

type StaticChartProps = {
  viewBox: string
  explored: FogMask | undefined
  sight: MapPoint | undefined
}

/**
 * Everything on the chart that does not move: the sheet, coasts, borders,
 * names and fog. It sits under the live layer and is redrawn only when the
 * view or the fog changes, never because a wave or the ship moved.
 */
const StaticChart = memo(({ viewBox, explored, sight }: StaticChartProps) => (
  <svg
    viewBox={viewBox}
    className="pointer-events-none absolute inset-0 block h-full w-full select-none"
    aria-hidden="true"
    fontFamily={MAP_FONT}
  >
    <defs>
      <clipPath id={SHEET_CLIP}>
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} />
      </clipPath>
    </defs>
    {/* the sheet: nothing drawn on it spills onto the table around it */}
    <g clipPath={`url(#${SHEET_CLIP})`}>
      <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={MAP_INK.sea} />
      <image href={basemapUrl} width={MAP_WIDTH} height={MAP_HEIGHT} preserveAspectRatio="none" />
      <Graticule />
      <RhumbLines />
      <StatesLayer />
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
      {explored !== undefined && <FogLayer explored={explored} sight={sight} />}
      <CompassRose />
      <ScaleBar />
      <Cartouche />
    </g>
  </svg>
))

/** An inked cross where the ship is bound in open water, as on a chart. */
const DestinationMark = ({ at }: { at: MapPoint }) => (
  <g
    transform={`translate(${at.x} ${at.y})`}
    stroke={MAP_INK.red}
    strokeWidth="1.6"
    strokeLinecap="round"
    pointerEvents="none"
  >
    <path d="M-4 -4 L4 4 M-4 4 L4 -4" />
    <circle r="7" fill="none" strokeWidth="0.7" strokeDasharray="2 2" />
  </g>
)

type ZoomControlsProps = {
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  canReset: boolean
}

const CONTROL_STYLE =
  'flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded border border-amber-900/50 bg-amber-50/90 text-lg leading-none text-stone-800 shadow hover:bg-amber-100 disabled:opacity-40'

const ZoomControls = ({ onZoomIn, onZoomOut, onReset, canReset }: ZoomControlsProps) => (
  <div className="absolute top-1/2 right-3 flex -translate-y-1/2 flex-col gap-1">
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
  hasWorkshop: boolean
  /** Known only by hearsay: the player has not seen its waters yet. */
  isRumour: boolean
  onSelect: (portId: PortId) => void
  onHover: ((portId: PortId | undefined) => void) | undefined
  /** Reach of a tap around the port, in map units. */
  hitRadius: number
}

const PortMarker = (props: PortMarkerProps) => {
  const { portId, isCurrent, isSelected, hasWorkshop, isRumour, onSelect, onHover, hitRadius } =
    props
  const isTouch = useRef(false)
  const { x, y } = project(PORT_POSITIONS[portId])
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={PORTS[portId].name}
      aria-pressed={isSelected}
      className="outline-none"
      style={{ cursor: PICK_CURSOR }}
      opacity={isRumour ? 0.6 : 1}
      onPointerDown={(event) => (isTouch.current = event.pointerType !== 'mouse')}
      onClick={(event) => {
        event.stopPropagation()
        onSelect(portId)
        // no hover on a touch screen: the tap itself opens the port's note
        if (isTouch.current) onHover?.(portId)
      }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover?.(portId)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onHover?.(undefined)}
      onFocus={() => onHover?.(portId)}
      onBlur={() => onHover?.(undefined)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onSelect(portId)
      }}
    >
      <circle cx={x} cy={y} r={hitRadius} fill="transparent" />
      {hasWorkshop && <WorkshopHouse x={x} y={y} />}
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

/**
 * A small house drawn around the port dot, the way old maps marked a
 * manufactory; it stays inside the marker so it never touches a label.
 */
const WorkshopHouse = ({ x, y }: MapPoint) => (
  <path
    d={`M ${x - 7} ${y + 6} V ${y - 2} L ${x} ${y - 9} L ${x + 7} ${y - 2} V ${y + 6} Z`}
    fill={MAP_INK.paper}
    stroke={MAP_INK.brown}
    strokeWidth="1.2"
    strokeLinejoin="round"
  >
    <title>Твоя майстерня</title>
  </path>
)

/** Double ink border, as on a printed sheet. */
const MapFrame = () => (
  <g fill="none" stroke={MAP_INK.brown} pointerEvents="none">
    <rect x="3" y="3" width={MAP_WIDTH - 6} height={MAP_HEIGHT - 6} strokeWidth="2" />
    <rect x="8" y="8" width={MAP_WIDTH - 16} height={MAP_HEIGHT - 16} strokeWidth="0.6" />
  </g>
)

/** Gun smoke where two ships fought: grey puffs drifting off, a flash now and then. */
const BattleSmoke = ({ at }: { at: MapPoint }) => (
  <g transform={`translate(${at.x} ${at.y})`} pointerEvents="none" aria-hidden="true">
    {[
      [-4, -3, 3.5, '0s'],
      [3, -5, 4, '1.1s'],
      [0, 1, 3, '2.2s'],
      [6, 0, 2.8, '3.3s'],
    ].map(([x, y, r, delay]) => (
      <circle
        key={String(delay)}
        className="port-smoke"
        cx={x}
        cy={y}
        r={r}
        fill="#cfc6b4"
        fillOpacity="0.85"
        stroke="#6b5a45"
        strokeWidth="0.6"
        style={{ animationDelay: String(delay) }}
      />
    ))}
    <path className="battle-flash" d="M-2 -2 l3 -4 l1 3 l3 -1 l-2 3 l3 2 l-4 0 z" fill="#d9822b" />
  </g>
)
