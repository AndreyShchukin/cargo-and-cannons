import type { ReactNode } from 'react'
import type { PlaceId } from './PortScene.tsx'

const INK = '#2f1e0f'
const GOLD = '#c99a3b'
const PLASTER = '#ecdfbf'
const ROOF = '#9a5a32'
const TIMBER = '#7a4a22'

/** Each place of the port as a small ink sign on a 32×32 board, for lists and buttons. */
const DRAWINGS = {
  tavern: (
    <>
      <path d="M9 9 H21 V27 H9 Z" fill={PLASTER} />
      <path d="M9 9 H21 V13 H9 Z" fill="#f7f0de" />
      <path d="M21 13 Q27 13 27 18 Q27 23 21 23" fill="none" strokeWidth="2" />
      <path d="M12 16 V24 M15 16 V24 M18 16 V24" strokeWidth="0.8" opacity="0.6" />
      <path d="M8 9 Q10 5 14 7 Q17 4 20 7 Q23 6 22 9" fill="#f7f0de" />
    </>
  ),
  market: (
    <>
      <path d="M4 13 L7 6 H25 L28 13 Z" fill={ROOF} />
      <path d="M10 6 L9 13 M16 6 V13 M22 6 L23 13" strokeWidth="2.4" stroke={PLASTER} />
      <path d="M4 13 L7 6 H25 L28 13 Z" fill="none" />
      <path d="M6 13 V27 M26 13 V27" strokeWidth="1.6" stroke={TIMBER} />
      <rect x="5" y="19" width="22" height="3" fill={TIMBER} />
      <path d="M8 19 q2 -5 5 -4 q3 -1 4 4 Z" fill="#d9c690" strokeWidth="0.9" />
      <circle cx="21" cy="17" r="2" fill={GOLD} strokeWidth="0.9" />
    </>
  ),
  bank: (
    <>
      <path d="M4 12 L16 4 L28 12 Z" fill="#d8c39a" />
      <circle cx="16" cy="9" r="1.8" fill={GOLD} strokeWidth="0.8" />
      <path d="M4 12 H28" strokeWidth="1.4" />
      <path d="M8 14 V24 M13 14 V24 M19 14 V24 M24 14 V24" strokeWidth="2" />
      <path d="M5 24 H27 V27 H5 Z" fill="#d8c39a" />
    </>
  ),
  workshops: (
    <>
      <path d="M5 14 L16 4 L27 14 V27 H5 Z" fill="#c08a5c" />
      <path d="M13 27 V20 Q16 17 19 20 V27" fill={TIMBER} />
      <rect x="14" y="9" width="4" height="5" fill={TIMBER} strokeWidth="0.8" />
      <rect x="6" y="20" width="6" height="7" rx="2" fill="#9a6a3a" strokeWidth="0.9" />
      <path d="M6 23.5 H12" strokeWidth="0.7" />
      <rect x="20" y="20" width="6" height="7" rx="2" fill="#9a6a3a" strokeWidth="0.9" />
      <path d="M20 23.5 H26" strokeWidth="0.7" />
    </>
  ),
  shipyard: (
    <>
      <path d="M4 24 Q16 31 28 24" fill="none" strokeWidth="2.4" stroke={TIMBER} />
      {[8, 12, 16, 20, 24].map((x) => (
        <path
          key={x}
          d={`M${x} ${x === 16 ? 28 : 26} Q${x - 4} 18 ${x - 1} 9`}
          fill="none"
          strokeWidth="1.5"
          stroke={TIMBER}
        />
      ))}
      <path d="M3 11 H29" strokeWidth="1.2" />
    </>
  ),
  harbour: (
    <g fill="none">
      <circle cx="16" cy="6.5" r="2.6" stroke={GOLD} strokeWidth="1.8" />
      <path d="M16 9 V27 M11 13 H21 M6 19 Q7.5 27 16 27 Q24.5 27 26 19" strokeWidth="2" />
      <path d="M4 21 L6 18.5 L8.5 20.5 M23.5 20.5 L26 18.5 L28 21" strokeWidth="1.6" />
    </g>
  ),
} as const satisfies Record<PlaceId, ReactNode>

type PlaceIconProps = {
  place: PlaceId
  className?: string
  /** Line colour; light ink for icons on the dark walnut buttons. */
  ink?: string
}

export const PlaceIcon = ({ place, className = 'h-7 w-7', ink = INK }: PlaceIconProps) => (
  <svg
    viewBox="0 0 32 32"
    className={className}
    stroke={ink}
    strokeWidth="1.2"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
  >
    {DRAWINGS[place]}
  </svg>
)

/** An hourglass, for waiting a day in port. */
export const Hourglass = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    stroke={INK}
    strokeWidth="1.4"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M6 3 H18 M6 21 H18" strokeWidth="2" stroke={TIMBER} />
    <path d="M7.5 3 Q7.5 9 12 12 Q16.5 9 16.5 3 Z" fill="#f4e9cc" />
    <path d="M7.5 21 Q7.5 15 12 12 Q16.5 15 16.5 21 Z" fill="#f4e9cc" />
    <path
      d="M9.5 7 Q12 9.5 14.5 7 Z M8.6 20.3 Q12 16.5 15.4 20.3 Z"
      fill={GOLD}
      strokeWidth="0.8"
    />
  </svg>
)
