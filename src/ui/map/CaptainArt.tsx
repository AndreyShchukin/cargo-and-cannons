import { useId } from 'react'
import type { BranchId } from '../../data/skills.ts'

/** Drawings for the captain's skill window and the new-level card: portrait, wax seal, branch crests. */

/** The captain in an oval brass frame: dark coat, wide hat, the sea behind. */
export const CaptainPortrait = ({ width, isPlain = false }: { width: number; isPlain?: boolean }) => {
  const id = useId()
  return (
    <svg width={width} height={(width * 108) / 92} viewBox="0 0 92 108" aria-hidden="true" className="shrink-0">
      <defs>
        <clipPath id={`${id}-oval`}>
          <ellipse cx="46" cy="54" rx="42" ry="50" />
        </clipPath>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efe1bd" />
          <stop offset="1" stopColor="#bfc3ab" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}-oval)`}>
        <rect width="92" height="108" fill={isPlain ? '#dcd6bd' : `url(#${id}-sky)`} />
        {!isPlain && (
          <path
            d="M0 70 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0"
            fill="none"
            stroke="#3f5a66"
            strokeWidth="1.4"
            opacity=".6"
          />
        )}
        <path d="M8 108 C12 84 28 78 46 78 C64 78 80 84 84 108Z" fill="#2f1e0f" />
        <path d="M37 79 L46 92 L55 79 Z" fill="#efe1bd" />
        {!isPlain && <path d="M30 86 L34 108 M62 86 L58 108" stroke="#b7791f" strokeWidth="1.4" />}
        <ellipse cx="46" cy="60" rx="12.5" ry="15" fill="#c9a27a" stroke="#2f1e0f" strokeWidth="1.4" />
        {!isPlain && <path d="M40 66 Q46 70 52 66" fill="none" stroke="#2f1e0f" strokeWidth="1.2" />}
        <path d="M34 50 Q46 22 58 50 Z" fill="#2f1e0f" />
        <path
          d="M18 50 Q46 34 74 50 Q60 44 46 46 Q32 44 18 50Z"
          fill="#2f1e0f"
          stroke="#d9a441"
          strokeWidth="1.2"
        />
      </g>
      <ellipse cx="46" cy="54" rx="42" ry="50" fill="none" stroke="#b7791f" strokeWidth={isPlain ? 5 : 4} />
      {!isPlain && <ellipse cx="46" cy="54" rx="44.5" ry="52.5" fill="none" stroke="#5a3a1c" strokeWidth="1.2" />}
    </svg>
  )
}

/** The captain's level pressed in red sealing wax. */
export const LevelSeal = ({ level, size }: { level: number; size: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="-36 -36 72 72"
    role="img"
    aria-label={`Рівень ${level}`}
    className="shrink-0 drop-shadow-[0_3px_3px_rgba(0,0,0,0.35)]"
  >
    <circle r="30" fill="#9a3412" stroke="#9a3412" strokeWidth="6" strokeDasharray="4 3.4" strokeLinecap="round" />
    <circle r="25" fill="#8a2f10" stroke="#6e2a0e" strokeWidth="2" />
    <circle r="20" fill="none" stroke="#c0603a" strokeWidth="1" strokeDasharray="1 2.5" />
    <path d="M-18 -8 A20 20 0 0 1 4 -19.5" fill="none" stroke="#e08a5a" strokeWidth="2" opacity=".55" />
    <text
      y="11"
      textAnchor="middle"
      fontFamily="Georgia, serif"
      fontSize={level >= 10 ? 28 : 30}
      fontWeight="700"
      fill="#f3d79b"
      stroke="#4a1e0e"
      strokeWidth="1"
      paintOrder="stroke"
    >
      {level}
    </text>
  </svg>
)

const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

/** Each branch's crest: scales for the merchant, a compass rose for the sailor, crossed blades for the warrior. */
const CRESTS: Record<BranchId, { lines: string; dark: string; light: string }> = {
  merchant: {
    lines: 'M0 -9 V8 M-5 8 H5 M-9 -6 H9',
    dark: 'M-9 -6 L-11.5 1 H-6.5 Z M9 -6 L6.5 1 H11.5 Z',
    light: '',
  },
  sailor: {
    lines: ring(0, 0, 7.5),
    dark: 'M0 -11 L2.5 -2.5 L11 0 L2.5 2.5 L0 11 L-2.5 2.5 L-11 0 L-2.5 -2.5Z',
    light: ring(0, 0, 2.2),
  },
  warrior: {
    lines: 'M-8 8 L8 -8 M8 8 L-8 -8 M-9 3 L-3 9 M9 3 L3 9',
    dark: '',
    light: ring(-9, 9, 1.8) + ring(9, 9, 1.8),
  },
}

export const BranchCrest = ({ branch, size }: { branch: BranchId; size: number }) => {
  const crest = CRESTS[branch]
  return (
    <svg
      width={size}
      height={size}
      viewBox="-17 -17 34 34"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.3)]"
    >
      <circle r="16" fill="#5a3a1c" stroke="#b7791f" strokeWidth="2" />
      <g transform="scale(1.05)" stroke="#f3d79b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={crest.lines} fill="none" />
        {crest.dark && <path d={crest.dark} fill="#7a4a22" />}
        {crest.light && <path d={crest.light} fill="#e9b866" />}
      </g>
    </svg>
  )
}
