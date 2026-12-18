import { chartArt } from './chartArt.ts'
import { CARTOUCHE, COMPASS, COMPASSES, GRATICULE_STEP, SCALE_BAR, SPHERE_LINES } from './decor.ts'
import { MAP_INK } from './palette.ts'
import { MAP_BOUNDS, MAP_HEIGHT, MAP_WIDTH, project } from './projection.ts'

const range = (from: number, to: number, step: number): number[] => {
  const start = Math.ceil(from / step) * step
  return Array.from({ length: Math.floor((to - start) / step) + 1 }, (_, i) => start + i * step)
}

/** Faint lines of latitude and longitude every five degrees. */
export const Graticule = () => (
  <g stroke={MAP_INK.brown} strokeWidth="0.4" opacity="0.35" pointerEvents="none">
    {range(MAP_BOUNDS.south, MAP_BOUNDS.north, GRATICULE_STEP).map((lat) => {
      const { y } = project({ lat, lon: 0 })
      return <line key={`lat-${lat}`} x1="0" x2={MAP_WIDTH} y1={y} y2={y} />
    })}
    {range(MAP_BOUNDS.west, MAP_BOUNDS.east, GRATICULE_STEP).map((lon) => {
      const { x } = project({ lat: 0, lon })
      return <line key={`lon-${lon}`} x1={x} x2={x} y1="0" y2={MAP_HEIGHT} />
    })}
  </g>
)

/** The equator, the tropics and the Arctic circle, drawn stronger than the grid. */
export const SphereLines = () => (
  <g stroke={MAP_INK.brown} opacity="0.4" pointerEvents="none">
    {SPHERE_LINES.map((lat) => {
      const { y } = project({ lat, lon: 0 })
      return (
        <line
          key={`sphere-${lat}`}
          x1="0"
          x2={MAP_WIDTH}
          y1={y}
          y2={y}
          strokeWidth={lat === 0 ? 1.6 : 1}
          strokeDasharray={lat === 0 ? undefined : '8 5'}
        />
      )
    })}
  </g>
)

/** Portolan rhumb lines fanning out from the compass rose across the whole sheet. */
export const RhumbLines = () => {
  const { x, y } = COMPASS.centre
  const reach = MAP_WIDTH * 1.5
  return (
    <g stroke={MAP_INK.brown} strokeWidth="0.5" opacity="0.34" pointerEvents="none">
      {Array.from({ length: 16 }, (_, i) => {
        const angle = (i * Math.PI) / 8
        return (
          <line
            key={i}
            x1={x}
            y1={y}
            x2={x + Math.sin(angle) * reach}
            y2={y - Math.cos(angle) * reach}
            strokeDasharray={i % 2 ? '4 3' : undefined}
          />
        )
      })}
    </g>
  )
}

export const CompassRoses = () => (
  <g pointerEvents="none">
    {COMPASSES.map(({ centre, radius }) => (
      <image
        key={centre.x}
        href={chartArt.compass}
        x={centre.x - radius * 1.27}
        y={centre.y - radius * 1.34}
        width={radius * 2.54}
        height={radius * 2.62}
      />
    ))}
  </g>
)

// Illuminations are painted beneath labels, ports and moving ships.
const VIGNETTES = [
  ['serpent', 49.1, -26.2, 85],
  ['whale', 31.4, -33.8, 109],
  ['whale', -19, -5, 137],
  ['serpent', -24, 64, 124],
  ['whale', 26, -139, 150],
  ['serpent', -30, -103, 166],
  ['forest', 47.2, -0.1, 32],
  ['forest', 49.3, 13.4, 38],
  ['forest', 57, 33, 72],
  ['forest', 51, -82, 72],
  ['forest', -5, -63, 80],
  ['forest', 58, 103, 84],
  ['peaks', 46.6, 8.4, 56],
  ['peaks', 42.9, 0.8, 38],
  ['peaks', 32.1, -1.9, 69],
  ['peaks', 28.9, 85, 100],
  ['peaks', -19, -66.8, 54],
  ['peaks', 44, -112, 82],
] as const

export const ChartVignettes = () => (
  <g pointerEvents="none">
    {VIGNETTES.map(([art, lat, lon, width]) => {
      const { x, y } = project({ lat, lon })
      const marine = art === 'serpent' || art === 'whale'
      return (
        <image
          key={lon}
          href={chartArt[art]}
          x={x - width / 2}
          y={y - width / 2}
          width={width}
          height={width}
          opacity={marine ? 0.76 : 0.64}
        />
      )
    })}
  </g>
)

/** Alternating black and white bar in nautical miles. */
export const ScaleBar = () => {
  const { origin, length, steps, miles } = SCALE_BAR
  const step = length / steps
  return (
    <g
      transform={`translate(${origin.x} ${origin.y})`}
      fontSize="7"
      fill={MAP_INK.paper}
      pointerEvents="none"
      aria-hidden="true"
    >
      {Array.from({ length: steps }, (_, i) => (
        <rect
          key={i}
          x={i * step}
          y="0"
          width={step}
          height="3"
          fill={i % 2 ? MAP_INK.paper : MAP_INK.brown}
          stroke={MAP_INK.brown}
          strokeWidth="0.5"
        />
      ))}
      {Array.from({ length: steps + 1 }, (_, i) => (
        <text key={i} x={i * step} y="-2" textAnchor="middle">
          {(miles / steps) * i}
        </text>
      ))}
      <text x={length / 2} y="11" textAnchor="middle" fontStyle="italic">
        морських миль
      </text>
    </g>
  )
}

/** Title panel with scrolled ends, the sheet's name and year. */
export const Cartouche = () => {
  const { centre, width, height } = CARTOUCHE
  const left = centre.x - width / 2
  const top = centre.y - height / 2
  const curl = height / 5
  return (
    <g pointerEvents="none" aria-hidden="true">
      <path
        d={`M${left + curl} ${top} H${left + width - curl} q${curl} 0 ${curl} ${curl} V${top + height - curl} q0 ${curl} ${-curl} ${curl} H${left + curl} q${-curl} 0 ${-curl} ${-curl} V${top + curl} q0 ${-curl} ${curl} ${-curl} Z`}
        fill={MAP_INK.paper}
        fillOpacity="0.85"
        stroke={MAP_INK.brown}
        strokeWidth="3"
      />
      <rect
        x={left + 10}
        y={top + 10}
        width={width - 20}
        height={height - 20}
        rx="10"
        fill="none"
        stroke={MAP_INK.brown}
        strokeWidth="1.2"
      />
      <text
        x={centre.x}
        y={centre.y - 4}
        textAnchor="middle"
        fontSize="30"
        letterSpacing="3"
        fill={MAP_INK.brown}
      >
        ОПИС УСЬОГО СВІТУ
      </text>
      <text
        x={centre.x}
        y={centre.y + 34}
        textAnchor="middle"
        fontSize="24"
        fontStyle="italic"
        fill={MAP_INK.brown}
      >
        Anno Domini 1600
      </text>
    </g>
  )
}
