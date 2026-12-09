import type { ReactNode } from 'react'
import type { GoodId } from '../data/goods.ts'

const INK = '#2f1e0f'
const GOLD = '#c99a3b'
const PARCHMENT = '#f4e9cc'

/** Each good drawn in the chart's ink, on a 48×48 board. */
const DRAWINGS = {
  grain: (
    <>
      <path d="M20 15 L17 5 M24 14 V3 M28 15 L31 5" fill="none" strokeWidth="1.2" />
      <g fill={GOLD} strokeWidth="0.8">
        <ellipse cx="17" cy="6" rx="1.6" ry="3" transform="rotate(-18 17 6)" />
        <ellipse cx="24" cy="4" rx="1.6" ry="3" />
        <ellipse cx="31" cy="6" rx="1.6" ry="3" transform="rotate(18 31 6)" />
      </g>
      <path d="M15 19 Q10 41 16 43 H32 Q38 41 33 19 Q24 15 15 19 Z" fill="#d6bd86" />
      <path d="M16 20 Q24 23 32 20" fill="none" strokeWidth="2.2" stroke="#7a4a22" />
      <path
        d="M20 28 Q19 36 21 41 M27 27 Q29 35 28 41"
        fill="none"
        strokeWidth="0.7"
        opacity="0.5"
      />
    </>
  ),
  wood: (
    <>
      {[
        [15, 33],
        [33, 33],
        [24, 18],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="8.5" fill="#b07a45" />
          <circle cx={x} cy={y} r="5.2" fill="#d4a46a" strokeWidth="0.8" />
          <circle cx={x} cy={y} r="2" fill="none" strokeWidth="0.7" />
        </g>
      ))}
    </>
  ),
  wine: (
    <>
      <path d="M13 8 Q8 24 13 40 H35 Q40 24 35 8 Z" fill="#8a5a2e" />
      <path
        d="M19 8.5 Q16.5 24 19 39.5 M29 8.5 Q31.5 24 29 39.5"
        fill="none"
        strokeWidth="0.7"
        opacity="0.6"
      />
      <path d="M11.4 14 H36.6 M11.4 34 H36.6" fill="none" stroke="#3d2410" strokeWidth="2.4" />
      <rect x="22" y="22" width="4" height="4" rx="1" fill={GOLD} strokeWidth="0.8" />
      <g fill="#6b2a4b" strokeWidth="0.6">
        <circle cx="38" cy="38" r="2.2" />
        <circle cx="42" cy="38" r="2.2" />
        <circle cx="40" cy="41.5" r="2.2" />
        <circle cx="40" cy="34.5" r="2.2" />
      </g>
    </>
  ),
  cloth: (
    <>
      <path d="M14 34 V44 L20 40.5 L26 44 V34" fill="#4d6680" />
      <path d="M9 14 H33 A6 10 0 0 1 33 34 H9 A6 10 0 0 1 9 14 Z" fill="#5b7895" />
      <ellipse cx="33" cy="24" rx="6" ry="10" fill="#7d97b0" />
      <path d="M33 18 A2.6 5 0 1 1 33 30 A1.6 3 0 1 1 33 22" fill="none" strokeWidth="0.8" />
      <path d="M12 19 H30 M12 29 H30" fill="none" stroke={GOLD} strokeWidth="1.2" />
    </>
  ),
  sugar: (
    <>
      <g fill="#8fa36f" strokeWidth="1">
        <path d="M9 44 L13 6 L16 6 L13 44 Z" />
        <path d="M15 44 L20 9 L23 9.5 L18 44 Z" />
      </g>
      <path
        d="M10.6 30 H14.4 M11.8 19 H15.2 M15.8 36 H19.2 M17.4 24 H21"
        fill="none"
        strokeWidth="1"
      />
      <path
        d="M14.5 7 Q8 3 5 7 M21.5 10 Q27 5 30 9"
        fill="none"
        stroke="#4f6b2a"
        strokeWidth="1.4"
      />
      <path d="M24 43 L26 19 Q27 10 33 10 Q39 10 40 19 L42 43 Z" fill="#fbf7ec" />
      <path d="M25 31 H41 L42 43 H24 Z" fill="#3f5a66" />
      <path d="M25.4 31 L41 37 M24.8 37 L41.6 33" fill="none" stroke="#c9a76b" strokeWidth="1" />
      <path d="M30 15 Q29 20 29.5 25" fill="none" stroke="#d8cfb8" strokeWidth="1.4" />
      <path d="M22 44 H44" fill="none" strokeWidth="1" opacity="0.5" />
    </>
  ),
  spices: (
    <>
      <path d="M8 22 Q24 9 40 22 Z" fill="#8d5829" />
      <rect x="8" y="22" width="32" height="18" fill="#7a4a22" />
      <path d="M8 27 H40 M16 13.5 V40 M32 13.5 V40" fill="none" stroke={GOLD} strokeWidth="1.6" />
      <rect x="21" y="25" width="6" height="7" rx="1" fill={GOLD} strokeWidth="0.8" />
      <g fill="#b5482a" strokeWidth="0.6">
        <path d="M38 10 q4 -2 6 2 q-3 1 -6 -2 Z" />
        <path d="M4 12 q3 -3 6 0 q-3 2 -6 0 Z" />
      </g>
    </>
  ),
  brandy: (
    <>
      <path d="M21 9 H27 V17 Q35 21 35 29 V43 H13 V29 Q13 21 21 17 Z" fill="#b5762f" />
      <path d="M16 26 Q16 21 21 19" fill="none" stroke="#f0cf8f" strokeWidth="1.4" />
      <rect x="20.5" y="4" width="7" height="6" rx="1" fill={GOLD} />
      <rect x="16" y="30" width="16" height="8" fill={PARCHMENT} strokeWidth="0.8" />
      <path d="M19 34 H29" fill="none" strokeWidth="0.7" />
    </>
  ),
  rum: (
    <>
      <path d="M21 4 H27 V17 A13 12 0 1 1 21 17 Z" fill="#344529" />
      <path d="M15 28 A9 8 0 0 1 21 21" fill="none" stroke="#8fa36f" strokeWidth="1.6" />
      <rect x="20" y="2" width="8" height="4" rx="1" fill={GOLD} />
      <path d="M17 33 Q24 36 31 33" fill="none" stroke={GOLD} strokeWidth="1.2" />
    </>
  ),
} as const satisfies Record<GoodId, ReactNode>

type GoodIconProps = { goodId: GoodId; className?: string }

export const GoodIcon = ({ goodId, className = 'h-12 w-12' }: GoodIconProps) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      {DRAWINGS[goodId]}
    </g>
  </svg>
)

/** A gold ducat, for prices. */
export const Coin = ({ className = 'inline h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
    <circle cx="8" cy="8" r="6.6" fill="#d9a94a" stroke="#6b4a14" strokeWidth="1.2" />
    <circle cx="8" cy="8" r="4.4" fill="none" stroke="#8a6420" strokeWidth="0.7" />
    <path
      d="M6.6 5.4 H8.4 Q10.6 5.4 10.6 8 Q10.6 10.6 8.4 10.6 H6.6 Z"
      fill="none"
      stroke="#6b4a14"
      strokeWidth="1"
    />
  </svg>
)

/** A ship's hold, as a small barrel, for cargo counts. */
export const Barrel = ({ className = 'inline h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
    <path
      d="M4.5 2 Q2.5 8 4.5 14 H11.5 Q13.5 8 11.5 2 Z"
      fill="#8a5a2e"
      stroke={INK}
      strokeWidth="1"
    />
    <path d="M3.6 5 H12.4 M3.6 11 H12.4" stroke={INK} strokeWidth="1.2" />
  </svg>
)

/** Crates stacked by how much of a good the port holds: none, little, some, plenty. */
export const Crates = ({ level }: { level: 0 | 1 | 2 | 3 }) => (
  <svg viewBox="0 0 21 16" className="inline h-4 w-6" aria-hidden="true">
    {(
      [
        [1, 7],
        [11, 7],
        [6, 0],
      ] as const
    ).map(([x, y], index) => (
      <g key={`${x}-${y}`} opacity={index < level ? 1 : 0.18}>
        <rect x={x} y={y} width="9" height="8.5" fill="#c08a4f" stroke={INK} strokeWidth="0.9" />
        <path d={`M${x} ${y} L${x + 9} ${y + 8.5}`} stroke={INK} strokeWidth="0.6" />
      </g>
    ))}
  </svg>
)
