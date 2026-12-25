import { INK, placed, type PlacedProps } from './sceneParts.ts'

/** The ship at anchor in the distance, bow to the right. */
export const FarShip = (at: PlacedProps) => (
  <g transform={placed(at)} stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
    <path d="M0 42 H66 L58 58 H9 Z" fill="#5a3a1c" />
    <path d="M18 42 V4 M40 42 V-2 M66 42 L82 32" fill="none" />
    <path d="M9 10 h18 v13 h-18 z M29 4 h22 v14 h-22 z M29 21 h22 v13 h-22 z" fill="#efe6cc" />
    <path d="M40 -2 l12 -4 l-12 -4 z" fill="#8a3a1e" />
  </g>
)

/** A sailor bent over a spade. */
export const Digger = ({ shirt, ...at }: PlacedProps & { shirt: string }) => (
  <g transform={placed(at)} stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
    <ellipse cx="4" cy="27" rx="17" ry="4" fill="#8f6f3c" opacity="0.5" stroke="none" />
    <path d="M-7 26 L-5 6 H7 L12 26 H5 L1 14 L-1 26 Z" fill="#4a3a2a" />
    <path d="M-7 8 Q-8 -14 2 -16 Q13 -15 10 8 Z" fill={shirt} />
    <circle cx="6" cy="-23" r="7" fill="#d8a878" />
    <path d="M-2 -25 Q0 -34 8 -32 Q15 -30 14 -25 Z" fill="#8a3a1e" />
    <path d="M10 -20 L34 20" strokeWidth="3.4" stroke="#6e4823" />
    <path d="M30 14 L42 22 L36 33 L27 23 Z" fill="#8b9093" />
    <path d="M4 -10 Q16 -6 18 -4 M6 -2 Q18 4 24 4" fill="none" strokeWidth="4" stroke="#d8a878" />
  </g>
)
