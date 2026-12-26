import { useId, useMemo } from 'react'
import { PORT_POSITIONS, type GeoPoint } from '../../data/map.ts'
import { ISLAND_POSITION } from '../../data/island.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import type { Convoy } from '../../engine/convoys.ts'
import { findSeaPath } from '../../engine/navigation.ts'
import { courseFix } from '../../engine/voyage.ts'
import { OVERVIEW_HREF, tilesFor } from '../map/basemap.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from '../map/projection.ts'
import { voyagePath } from '../map/voyagePath.ts'

type Stop = { name: string; at: GeoPoint }

const ISLAND: Stop = { name: 'Острів', at: ISLAND_POSITION }

const stopOf = (port: PortId): Stop => ({ name: PORTS[port].name, at: PORT_POSITIONS[port] })

/** The places the ship goes round, in order. */
const stopsOf = ({ order, supply, route, port }: Convoy): Stop[] => {
  if (order) return [stopOf(order.port)]
  if (supply) return [stopOf(supply.port), ISLAND]
  if (route) return route.stops.map((stop) => stopOf(stop.port))
  return port ? [stopOf(port)] : []
}

/** Sea paths take a search over the whole grid, and the same few legs are asked for all the time. */
const legs = new Map<string, readonly MapPoint[]>()

const legBetween = (from: Stop, to: Stop): readonly MapPoint[] => {
  const key = `${from.name}/${to.name}`
  const known = legs.get(key)
  if (known) return known
  const path = findSeaPath(from.at, to.at)
  const leg = path ? voyagePath(path.points) : []
  legs.set(key, leg)
  return leg
}

/** The chart is this much wider than high. */
const ASPECT = 1.7
/** Never closer than this, in map units, so that the coast can be recognised. */
const LEAST_HEIGHT = 170
const MARGIN = 1.35

const frameOf = (points: readonly MapPoint[]) => {
  const xs = points.map(({ x }) => x)
  const ys = points.map(({ y }) => y)
  const west = Math.min(...xs)
  const north = Math.min(...ys)
  const width = Math.max(...xs) - west
  const height = Math.max(...ys) - north
  const tall = Math.min(MAP_HEIGHT, Math.max(LEAST_HEIGHT, height * MARGIN, (width * MARGIN) / ASPECT))
  const wide = tall * ASPECT
  return {
    x: west + width / 2 - wide / 2,
    y: Math.min(MAP_HEIGHT - tall, Math.max(0, north + height / 2 - tall / 2)),
    width: wide,
    height: tall,
  }
}

const lineOf = (points: readonly MapPoint[]): string =>
  points.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

/** Pixels the chart is about as high as on screen, with room for sharp phone screens. */
const DRAWN_HEIGHT = 400

/** A captain's chart: the ports of his route, the line he sails and where he is now. */
export const RouteChart = ({ convoy }: { convoy: Convoy }) => {
  const shadow = useId()
  const { stops, lines } = useMemo(() => {
    const places = stopsOf(convoy)
    const isRound = places.length > 1
    const drawn = isRound
      ? places.map((place, i) => legBetween(place, places[(i + 1) % places.length] ?? place))
      : []
    // Out and back along the same water is one line.
    const unique = places.length === 2 ? drawn.slice(0, 1) : drawn
    return { stops: places, lines: unique }
  }, [convoy])
  const ship = project(convoy.course ? courseFix(convoy.course).at : convoy.at)
  const pins = stops.map(({ name, at }) => ({ name, ...project(at) }))
  const box = frameOf([...lines.flat(), ...pins, ship])
  // On the chart's own scale one unit is about a pixel of a drawing this high.
  const unit = box.height / 200
  const tiles = tilesFor(box, DRAWN_HEIGHT / box.height)
  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      className="chartlet"
      aria-hidden="true"
    >
      <defs>
        <filter id={shadow} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy={unit} stdDeviation={unit} floodOpacity=".5" />
        </filter>
      </defs>
      {/* A second sheet beside the first for courses across the Pacific edge. */}
      {[0, MAP_WIDTH, -MAP_WIDTH].map((shift) => (
        <image key={shift} href={OVERVIEW_HREF} x={shift} y="0" width={MAP_WIDTH} height={MAP_HEIGHT} preserveAspectRatio="none" />
      ))}
      {tiles.map(({ key, href, ...tile }) => (
        <image key={key} href={href} {...tile} preserveAspectRatio="none" />
      ))}
      {lines.map((line, i) => (
        <g key={i} fill="none" strokeLinecap="round">
          <path d={lineOf(line)} stroke="#f7ecd0" strokeWidth={4.5 * unit} opacity=".75" />
          <path d={lineOf(line)} stroke="#8a3a1e" strokeWidth={2.2 * unit} strokeDasharray={`${6 * unit} ${5 * unit}`} />
        </g>
      ))}
      {pins.map(({ name, x, y }, i) => {
        const isLeft = x > box.x + box.width * 0.72
        return (
          <g key={`${name}/${i}`}>
            <circle cx={x} cy={y} r={4.5 * unit} fill="#8a3a1e" stroke="#fbf5e4" strokeWidth={1.5 * unit} />
            <text
              x={x + (isLeft ? -8 : 8) * unit}
              y={y - 5 * unit}
              textAnchor={isLeft ? 'end' : 'start'}
              fontSize={13 * unit}
              strokeWidth={3 * unit}
              className="chartlet-name"
            >
              {name}
            </text>
          </g>
        )
      })}
      <g transform={`translate(${ship.x} ${ship.y}) scale(${unit})`} filter={`url(#${shadow})`}>
        <circle r="11" fill="#33291f" stroke="#e8c66e" strokeWidth="1.8" />
        <path d="M-7 2.5H7L4.5 6.5H-4.5ZM-.5-7V1.200H-5.5ZM1-6V1.200H5.5Z" fill="#f6ecd2" />
      </g>
    </svg>
  )
}
