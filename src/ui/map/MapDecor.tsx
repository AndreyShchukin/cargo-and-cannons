import { CARTOUCHE, COMPASS, COMPASSES, GRATICULE_STEP, SCALE_BAR, SPHERE_LINES } from './decor.ts'
import { MAP_INK } from './palette.ts'
import { MAP_BOUNDS, MAP_HEIGHT, MAP_WIDTH, project } from './projection.ts'

const range = (from: number, to: number, step: number): number[] => {
  const start = Math.ceil(from / step) * step
  return Array.from({ length: Math.floor((to - start) / step) + 1 }, (_, i) => start + i * step)
}

/** Faint lines of latitude and longitude every five degrees. */
export const Graticule = () => (
  <g stroke={MAP_INK.brown} strokeWidth="0.35" opacity="0.28" pointerEvents="none">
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
    <g stroke={MAP_INK.brown} strokeWidth="0.4" opacity="0.16" pointerEvents="none">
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

const POINT_NAMES = ['П', 'С', 'Пд', 'З'] as const

/** Every compass rose on the sheet. */
export const CompassRoses = () => (
  <>
    {COMPASSES.map(({ centre, radius }) => (
      <CompassRose key={`${centre.x}-${centre.y}`} centre={centre} r={radius} />
    ))}
  </>
)

type CompassRoseProps = { centre: { x: number; y: number }; r: number }

/** A sixteen-point compass rose with a fleur-de-lis north, as on sea charts. */
const CompassRose = ({ centre, r }: CompassRoseProps) => {
  const ink = r / 26
  const star = (count: number, outer: number, inner: number, offset: number): string =>
    Array.from({ length: count * 2 }, (_, i) => {
      const angle = offset + (i * Math.PI) / count
      const length = i % 2 === 0 ? outer : inner
      return `${(Math.sin(angle) * length).toFixed(2)},${(-Math.cos(angle) * length).toFixed(2)}`
    }).join(' ')
  return (
    <g
      transform={`translate(${centre.x} ${centre.y})`}
      stroke={MAP_INK.brown}
      strokeWidth={0.5 * ink}
      strokeLinejoin="round"
      pointerEvents="none"
      aria-hidden="true"
    >
      <circle r={r * 0.72} fill={MAP_INK.paper} fillOpacity="0.55" />
      <circle r={r * 0.72} fill="none" strokeWidth={0.8 * ink} />
      <circle r={r * 0.64} fill="none" strokeWidth={0.3 * ink} />
      <polygon points={star(8, r * 0.62, r * 0.14, Math.PI / 8)} fill="#c9b48a" />
      <polygon points={star(4, r * 0.9, r * 0.18, Math.PI / 4)} fill="#8a6a3e" />
      <polygon points={star(4, r, r * 0.2, 0)} fill={MAP_INK.paper} />
      {/* shade one half of each main point for the engraved look */}
      {[0, 1, 2, 3].map((i) => (
        <polygon
          key={i}
          transform={`rotate(${i * 90})`}
          points={`0,${-r} 0,0 ${(r * 0.2 * Math.SQRT1_2).toFixed(2)},${(-r * 0.2 * Math.SQRT1_2).toFixed(2)}`}
          fill={MAP_INK.brown}
        />
      ))}
      <circle r={1.6 * ink} fill={MAP_INK.red} />
      {/* fleur-de-lis marking north */}
      <path
        transform={`translate(0 ${-r - 5 * ink}) scale(${0.9 * ink})`}
        d="M0 -4 C1.4 -2.2 1.4 -0.8 0 0.8 C-1.4 -0.8 -1.4 -2.2 0 -4 Z M-0.5 0.4 C-2.2 -1.6 -3.8 -0.4 -2.6 1.2 M0.5 0.4 C2.2 -1.6 3.8 -0.4 2.6 1.2 M-2.6 1.5 H2.6"
        fill={MAP_INK.red}
        stroke={MAP_INK.red}
        strokeWidth="0.5"
      />
      {POINT_NAMES.slice(1).map((name, i) => {
        const angle = ((i + 1) * Math.PI) / 2
        const d = r + 6 * ink
        return (
          <text
            key={name}
            x={Math.sin(angle) * d}
            y={-Math.cos(angle) * d + 2.5 * ink}
            textAnchor="middle"
            fontSize={7 * ink}
            fill={MAP_INK.brown}
            stroke="none"
          >
            {name}
          </text>
        )
      })}
    </g>
  )
}

/** Alternating black and white bar in nautical miles. */
export const ScaleBar = () => {
  const { origin, length, steps, miles } = SCALE_BAR
  const step = length / steps
  return (
    <g
      transform={`translate(${origin.x} ${origin.y})`}
      fontSize="6"
      fill={MAP_INK.brown}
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
