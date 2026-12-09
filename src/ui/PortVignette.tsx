import type { PortId } from '../data/ports.ts'
import { buildingsOf, type Building } from './townSkyline.ts'

const INK = '#2f1e0f'
const STONE = '#d8c39a'
const STONE_DARK = '#b89a68'
const ROOF = '#9a5a32'
const SEA = '#9fb0a6'

export const BuildingShape = ({ x, width, height, tower }: Building) => {
  const top = 64 - height
  const middle = x + width / 2
  return (
    <g>
      <rect x={x} y={top} width={width} height={height} fill={STONE} />
      {tower === 'none' && (
        <path d={`M${x - 1} ${top} L${middle} ${top - 7} L${x + width + 1} ${top} Z`} fill={ROOF} />
      )}
      {tower === 'spire' && (
        <>
          <rect x={middle - 4} y={top - 14} width="8" height="14" fill={STONE_DARK} />
          <path
            d={`M${middle - 5} ${top - 14} L${middle} ${top - 34} L${middle + 5} ${top - 14} Z`}
            fill={ROOF}
          />
        </>
      )}
      {tower === 'dome' && (
        <path
          d={`M${x + 2} ${top} A${width / 2 - 2} ${width / 2.4} 0 0 1 ${x + width - 2} ${top} Z`}
          fill={STONE_DARK}
        />
      )}
      {tower === 'minaret' && (
        <>
          <rect x={middle - 2.5} y={top - 26} width="5" height="26" fill={STONE} />
          <path d={`M${middle - 4} ${top - 18} H${middle + 4}`} strokeWidth="1.4" />
          <path
            d={`M${middle - 2.5} ${top - 26} L${middle} ${top - 33} L${middle + 2.5} ${top - 26} Z`}
            fill={STONE_DARK}
          />
        </>
      )}
      <path
        d={`M${x + 4} ${top + 6} v4 M${x + width - 5} ${top + 6} v4 M${x + 4} ${top + 15} v4`}
        strokeWidth="1.2"
        opacity={height > 20 ? 0.7 : 0}
      />
    </g>
  )
}

/** A moored ship seen from the quay: hull and bare masts with furled yards. */
const MooredShip = ({ x, scale }: { x: number; scale: number }) => (
  <g transform={`translate(${x} 70) scale(${scale})`}>
    <path d="M-22 -4 H22 L17 4 H-17 Z" fill="#6b3f1d" />
    <path d="M-12 -4 V-40 M3 -4 V-46 M15 -4 V-34 M22 -6 L32 -14" fill="none" strokeWidth="1.4" />
    <path
      d="M-19 -30 H-5 M-6 -36 H12 M-4 -24 H10 M9 -26 H21"
      fill="none"
      strokeWidth="2.4"
      stroke="#e8dcbc"
    />
    <path d="M-19 -30 H-5 M-6 -36 H12 M-4 -24 H10 M9 -26 H21" fill="none" strokeWidth="0.6" />
    <path d="M3 -46 L-4 -45 L3 -44 Z" fill="#7a4a22" strokeWidth="0.6" />
  </g>
)

/** An engraving of the harbour across the top of the port's ledger. */
export const PortVignette = ({ portId }: { portId: PortId }) => (
  <svg
    viewBox="0 0 600 90"
    preserveAspectRatio="xMaxYMax slice"
    className="absolute right-0 bottom-0 h-24 w-full sm:h-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="vignette-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f7eed6" />
        <stop offset="1" stopColor="#ecdcb4" />
      </linearGradient>
      <linearGradient id="vignette-fade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#f4e9cc" />
        <stop offset="0.35" stopColor="#f4e9cc" stopOpacity="0.85" />
        <stop offset="0.6" stopColor="#f4e9cc" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="600" height="90" fill="url(#vignette-sky)" />
    <g stroke={INK} strokeWidth="0.8" opacity="0.18">
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M520 30 L${300 + i * 22} -10`} />
      ))}
    </g>
    <path d="M140 64 Q300 52 600 58 V64 Z" fill="#c6b08a" opacity="0.6" />
    <g stroke={INK} strokeWidth="0.9" strokeLinejoin="round">
      {buildingsOf(portId).map((building) => (
        <BuildingShape key={building.x} {...building} />
      ))}
      <rect x="140" y="64" width="460" height="5" fill={STONE_DARK} />
      <rect x="140" y="69" width="460" height="21" fill={SEA} stroke="none" />
      <MooredShip x={250} scale={1} />
      <MooredShip x={420} scale={0.8} />
      <path
        d="M150 78 q6 -3 12 0 t12 0 M230 84 q6 -3 12 0 t12 0 M330 78 q6 -3 12 0 t12 0 M470 84 q6 -3 12 0 t12 0 M540 77 q6 -3 12 0 t12 0"
        fill="none"
        strokeWidth="0.8"
        opacity="0.6"
      />
    </g>
    <rect width="600" height="90" fill="url(#vignette-fade)" />
  </svg>
)
