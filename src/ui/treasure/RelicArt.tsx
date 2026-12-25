import type { ReactNode } from 'react'
import type { RelicId } from '../../data/relics.ts'

/** The relics drawn as things lying on a table, each on a 100×100 field with its own small shadow. */

const INK = '#2f1e0f'
const BRASS = '#b98b3a'
const BRASS_LIT = '#e6c273'
const BRASS_DARK = '#7a5620'
const WALNUT = '#6e4823'
const WALNUT_LIT = '#94683a'
const STEEL = '#8b9093'
const STEEL_LIT = '#c3c8c8'
const SILVER = '#b9b8ad'
const SILVER_LIT = '#e9e6d8'
const IVORY = '#efe1bd'

const DRAWINGS: Record<RelicId, ReactNode> = {
  pistol: (
    <g transform="rotate(-24 50 50)">
      <path
        d="M6 41 H62 Q70 41 74 47 L92 70 Q95 77 88 81 Q80 84 76 76 L62 56 Q59 53 52 53 H6 Z"
        fill={WALNUT}
        stroke={INK}
        strokeWidth="1.6"
      />
      <path d="M8 43 H60 Q68 43 72 49 L78 57" fill="none" stroke={WALNUT_LIT} strokeWidth="2" />
      <rect x="1" y="36" width="58" height="8" rx="2" fill={STEEL} stroke={INK} strokeWidth="1.4" />
      <path d="M4 38.4 H56" stroke={STEEL_LIT} strokeWidth="1.8" />
      <path d="M12 36 v8 M30 36 v8 M46 36 v8" stroke={BRASS} strokeWidth="2.6" />
      <circle cx="58" cy="48" r="8.5" fill={STEEL} stroke={INK} strokeWidth="1.4" />
      <circle cx="58" cy="48" r="4.6" fill={BRASS} stroke={INK} strokeWidth="1" />
      <path d="M58 43.4 v9.2 M53.4 48 h9.2" stroke={BRASS_DARK} strokeWidth="1.2" />
      <path
        d="M63 41 Q61 32 53 31 L50 34 Q57 36 58 42 Z"
        fill={STEEL}
        stroke={INK}
        strokeWidth="1.2"
      />
      <path d="M56 57 Q56 68 66 65" fill="none" stroke={BRASS_DARK} strokeWidth="2.6" />
      <ellipse
        cx="86"
        cy="76"
        rx="8"
        ry="6.5"
        transform="rotate(38 86 76)"
        fill={IVORY}
        stroke={INK}
        strokeWidth="1.4"
      />
      <circle cx="87" cy="77" r="2" fill={BRASS} />
      <path d="M69 52 l5 6 M72 50 l5 6" stroke={IVORY} strokeWidth="1.4" />
    </g>
  ),
  compass: (
    <>
      <rect
        x="14"
        y="16"
        width="72"
        height="72"
        rx="9"
        fill={IVORY}
        stroke={INK}
        strokeWidth="1.8"
      />
      <rect
        x="18"
        y="20"
        width="64"
        height="64"
        rx="6"
        fill="none"
        stroke={BRASS_DARK}
        strokeWidth="1.2"
      />
      <circle cx="50" cy="52" r="28" fill={BRASS} stroke={INK} strokeWidth="1.6" />
      <circle cx="50" cy="52" r="23.5" fill="#fbf5e4" stroke={BRASS_DARK} strokeWidth="1" />
      <path
        d="M50 31 L53.5 48.5 L71 52 L53.5 55.5 L50 73 L46.5 55.5 L29 52 L46.5 48.5 Z"
        fill="#c9ad78"
        stroke={INK}
        strokeWidth="0.8"
      />
      <g transform="rotate(28 50 52)">
        <path d="M50 32 L54 52 H46 Z" fill="#8a3a1e" stroke={INK} strokeWidth="1" />
        <path d="M50 72 L54 52 H46 Z" fill="#3f5a66" stroke={INK} strokeWidth="1" />
      </g>
      <circle cx="50" cy="52" r="2.6" fill={BRASS_LIT} stroke={INK} strokeWidth="1" />
      <path
        d="M33 41 Q40 31 52 31"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.7"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M22 24 h5 M73 24 h5 M22 80 h5 M73 80 h5"
        stroke={BRASS}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  lens: (
    <>
      <path d="M62 62 L88 88" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M62 62 L88 88" stroke={WALNUT} strokeWidth="8" strokeLinecap="round" />
      <path d="M64 61 L88 85" stroke={WALNUT_LIT} strokeWidth="2" strokeLinecap="round" />
      <circle cx="42" cy="42" r="31" fill={BRASS} stroke={INK} strokeWidth="1.8" />
      <circle cx="42" cy="42" r="25" fill="#a9c0c2" stroke={BRASS_DARK} strokeWidth="1.4" />
      <path d="M22 50 A22 22 0 0 0 60 55 A30 30 0 0 1 22 50 Z" fill="#6f8f96" opacity="0.7" />
      <path
        d="M27 34 Q33 23 46 23"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.9"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="25" cy="43" r="2" fill="#fff" opacity="0.8" />
      <path d="M17 27 A29 29 0 0 1 40 13" fill="none" stroke={BRASS_LIT} strokeWidth="2" />
      <path d="M59 66 L66 59" stroke={BRASS_LIT} strokeWidth="4" />
    </>
  ),
  astrolabe: (
    <>
      <path d="M50 4 a7 7 0 1 1 -0.1 0" fill="none" stroke={BRASS_DARK} strokeWidth="3" />
      <path d="M43 18 h14 l-3 8 h-8 z" fill={BRASS} stroke={INK} strokeWidth="1.3" />
      <circle cx="50" cy="58" r="37" fill={BRASS} stroke={INK} strokeWidth="1.8" />
      <circle cx="50" cy="58" r="32" fill="none" stroke={BRASS_LIT} strokeWidth="2" />
      <circle
        cx="50"
        cy="58"
        r="34.6"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeDasharray="0.8 3.7"
      />
      <path
        d="M46 32 A27 27 0 0 0 24 54 H46 Z M54 32 A27 27 0 0 1 76 54 H54 Z M46 84 A27 27 0 0 1 24 62 H46 Z M54 84 A27 27 0 0 0 76 62 H54 Z"
        fill="#3a2412"
        stroke={BRASS_DARK}
        strokeWidth="1.4"
      />
      <g transform="rotate(-34 50 58)">
        <path
          d="M17 58 L47 54.5 H53 L83 58 L53 61.5 H47 Z"
          fill={BRASS_LIT}
          stroke={INK}
          strokeWidth="1.2"
        />
        <rect x="24" y="52" width="5" height="12" fill={BRASS} stroke={INK} strokeWidth="1" />
        <rect x="71" y="52" width="5" height="12" fill={BRASS} stroke={INK} strokeWidth="1" />
      </g>
      <circle cx="50" cy="58" r="4" fill={BRASS_DARK} stroke={INK} strokeWidth="1" />
    </>
  ),
  whistle: (
    <>
      <path
        d="M24 36 Q4 52 18 72 Q34 92 60 82 Q82 73 78 54"
        fill="none"
        stroke="#8a3a1e"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g transform="rotate(-18 50 45)">
        <path
          d="M20 38 Q48 33 74 40 L74 45 Q48 42 20 45 Z"
          fill={SILVER}
          stroke={INK}
          strokeWidth="1.5"
        />
        <path d="M22 40 Q48 35.5 72 41.5" fill="none" stroke={SILVER_LIT} strokeWidth="1.8" />
        <path d="M30 45 L68 45 L62 57 L42 57 Z" fill={SILVER} stroke={INK} strokeWidth="1.4" />
        <path d="M37 48 h25 M40 52 h20" stroke="#7f7e74" strokeWidth="1.2" />
        <circle cx="80" cy="44" r="9.5" fill={SILVER} stroke={INK} strokeWidth="1.6" />
        <circle cx="77" cy="40.5" r="3" fill={SILVER_LIT} />
        <ellipse cx="78" cy="36" rx="3.4" ry="1.6" fill={INK} />
        <circle cx="50" cy="60.5" r="3.6" fill="none" stroke={SILVER} strokeWidth="2.4" />
      </g>
    </>
  ),
  ring: (
    <>
      <ellipse cx="50" cy="63" rx="28" ry="25" fill="none" stroke={INK} strokeWidth="12" />
      <ellipse cx="50" cy="63" rx="28" ry="25" fill="none" stroke={BRASS} strokeWidth="9" />
      <path
        d="M25 72 Q34 87 52 88"
        fill="none"
        stroke={BRASS_LIT}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M28 40 L36 47 H64 L72 40 L66 18 H34 Z" fill={BRASS} stroke={INK} strokeWidth="1.6" />
      <ellipse cx="50" cy="29" rx="23" ry="17" fill={BRASS_LIT} stroke={INK} strokeWidth="1.6" />
      <ellipse
        cx="50"
        cy="29"
        rx="18"
        ry="12.6"
        fill="#7a2f22"
        stroke={BRASS_DARK}
        strokeWidth="1.4"
      />
      <path
        d="M50 19 V35 M45 23.5 h10 M42 31 Q43 38 50 38 Q57 38 58 31 M42 31 l-1.8 3 M58 31 l1.8 3"
        fill="none"
        stroke="#f0c9a0"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  bezoar: (
    <>
      <path d="M50 8 a6 6 0 1 1 -0.1 0" fill="none" stroke={BRASS} strokeWidth="3" />
      <path d="M42 24 h16 l4 9 h-24 z" fill={BRASS} stroke={INK} strokeWidth="1.4" />
      <path
        d="M50 29 Q77 31 80 58 Q80 86 50 89 Q20 86 20 58 Q23 31 50 29 Z"
        fill="#7d7a55"
        stroke={INK}
        strokeWidth="1.7"
      />
      <path
        d="M30 45 Q36 35 47 34"
        fill="none"
        stroke="#b9b58a"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill="none" stroke={BRASS_LIT} strokeWidth="2.4">
        <path d="M50 30 V89 M50 30 Q28 50 36 86 M50 30 Q72 50 64 86" />
        <path d="M21 53 Q50 64 79 53 M24 72 Q50 83 76 72" />
      </g>
      <g fill="#8a3a1e" stroke={INK} strokeWidth="0.9">
        <circle cx="50" cy="59" r="3.6" />
        <circle cx="33" cy="58" r="3" />
        <circle cx="67" cy="58" r="3" />
        <circle cx="50" cy="78" r="3" />
      </g>
    </>
  ),
  icon: (
    <>
      <path
        d="M18 34 Q18 8 50 6 Q82 8 82 34 V94 H18 Z"
        fill={SILVER}
        stroke={INK}
        strokeWidth="1.8"
      />
      <path
        d="M22 35 Q22 12 50 10 Q78 12 78 35 V90 H22 Z"
        fill="none"
        stroke="#7f7e74"
        strokeWidth="1.6"
        strokeDasharray="3 2.6"
      />
      <path
        d="M29 38 Q29 19 50 17 Q71 19 71 38 V84 H29 Z"
        fill="#d3a94e"
        stroke={INK}
        strokeWidth="1.3"
      />
      <circle cx="50" cy="40" r="15" fill={BRASS_LIT} stroke={BRASS_DARK} strokeWidth="1.5" />
      <path d="M31 84 Q31 60 50 57 Q69 60 69 84 Z" fill="#6d3226" stroke={INK} strokeWidth="1.2" />
      <path d="M45 58 L50 84 L55 58 Z" fill={IVORY} stroke={INK} strokeWidth="0.8" />
      <path d="M50 64 v8 M46.5 67 h7" stroke={INK} strokeWidth="1.5" />
      <path
        d="M42 38 Q42 28 50 28 Q58 28 58 38 Q58 45 50 46 Q42 45 42 38 Z"
        fill="#c99a6b"
        stroke={INK}
        strokeWidth="1"
      />
      <path
        d="M42 39 Q42 53 50 55 Q58 53 58 39 Q55 45 50 44 Q45 45 42 39 Z"
        fill="#e8e2d2"
        stroke={INK}
        strokeWidth="0.9"
      />
      <path d="M46 37 h2 M52 37 h2" stroke={INK} strokeWidth="1.5" />
      <path d="M36 74 h8 v9 h-8 z" fill={BRASS} stroke={INK} strokeWidth="1" />
    </>
  ),
  quadrant: (
    <>
      <path d="M12 14 H88 V24 H24 V88 H12 Z" fill={BRASS} stroke={INK} strokeWidth="1.8" />
      <path d="M15 17 H85 M15 17 V85" stroke={BRASS_LIT} strokeWidth="2" />
      <path
        d="M80 24 A58 58 0 0 1 24 80 V71 A49 49 0 0 0 71 24 Z"
        fill={BRASS}
        stroke={INK}
        strokeWidth="1.5"
      />
      <path
        d="M76 32 l-8 -1.4 M73 42 l-7.6 -2.6 M68 51 l-7 -4 M61.5 59.5 l-5.8 -5.8 M53 67 l-4.4 -7 M44 72.5 l-3 -7.6 M34 76 l-1.6 -8"
        stroke={INK}
        strokeWidth="1.5"
      />
      <path d="M24 24 L58 82" stroke={INK} strokeWidth="1.3" />
      <path d="M58 78 Q66 84 61 92 Q53 93 52 85 Z" fill={STEEL} stroke={INK} strokeWidth="1.4" />
      <circle cx="24" cy="24" r="4" fill={BRASS_DARK} stroke={INK} strokeWidth="1.2" />
    </>
  ),
  mallet: (
    <g transform="rotate(-32 50 50)">
      <rect
        x="45"
        y="38"
        width="10"
        height="58"
        rx="4"
        fill={WALNUT}
        stroke={INK}
        strokeWidth="1.6"
      />
      <path d="M48 44 V92" stroke={WALNUT_LIT} strokeWidth="2" />
      <rect
        x="16"
        y="10"
        width="68"
        height="32"
        rx="5"
        fill="#c08f4f"
        stroke={INK}
        strokeWidth="1.8"
      />
      <path
        d="M20 17 H80 M20 24 Q50 20 80 25 M20 34 H80"
        fill="none"
        stroke="#9a6d35"
        strokeWidth="1.5"
      />
      <path d="M24 10 V42 M76 10 V42" stroke={STEEL} strokeWidth="5" />
      <path d="M23 10 V42 M75 10 V42" stroke={STEEL_LIT} strokeWidth="1.4" />
      <path
        d="M50 18 v16 M45 22 h10 M43 29 q1 6 7 6 q6 0 7 -6"
        fill="none"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
  ),
  krakenEye: (
    <>
      <path
        d="M22 82 Q50 96 78 82 L72 70 H28 Z"
        fill={WALNUT}
        stroke={INK}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M26 80 Q50 91 74 80" fill="none" stroke={WALNUT_LIT} strokeWidth="2" />
      <circle cx="50" cy="44" r="36" fill="#a8641c" stroke={INK} strokeWidth="2" />
      <circle cx="50" cy="44" r="29" fill="#d08f2c" />
      <path
        d="M50 15 V24 M50 64 V73 M21 44 H31 M69 44 H79 M29.5 23.5 l7 7 M63.5 57.5 l7 7 M70.5 23.5 l-7 7 M36.5 57.5 l-7 7 M39 17 l3 9 M61 17 l-3 9 M39 71 l3 -9 M61 71 l-3 -9 M23 33 l9 4 M77 33 l-9 4 M23 55 l9 -4 M77 55 l-9 -4"
        stroke="#8a4f14"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="50" cy="44" r="19" fill="#eabb52" />
      <path d="M50 21 Q60 44 50 67 Q40 44 50 21 Z" fill="#1c120a" />
      <path d="M27 34 Q32 19 46 15" fill="none" stroke="#fbe7b4" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M18 58 Q24 82 50 84 Q76 82 82 58"
        fill="none"
        stroke={BRASS}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </>
  ),
  deadLantern: (
    <>
      <circle cx="50" cy="56" r="42" fill="#8fc4a4" opacity="0.22" />
      <path d="M36 22 Q50 -4 64 22" fill="none" stroke={INK} strokeWidth="6" />
      <path d="M36 22 Q50 -4 64 22" fill="none" stroke={BRASS_DARK} strokeWidth="3" />
      <path
        d="M30 32 L42 18 H58 L70 32 Z"
        fill={BRASS_DARK}
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M36 29 L44 21 H50 L44 29 Z" fill={BRASS} />
      <path d="M33 32 H67 V80 H33 Z" fill="#40584c" stroke={INK} strokeWidth="1.8" />
      <path d="M37 35 H63 V77 H37 Z" fill="#8db69a" />
      <path d="M50 38 Q63 56 50 74 Q37 56 50 38 Z" fill="#d3ecc9" />
      <path d="M50 50 Q56 60 50 70 Q44 60 50 50 Z" fill="#f8fbe6" />
      <path d="M50 33 V79 M33 56 H67" stroke={BRASS_DARK} strokeWidth="3" />
      <path d="M40 38 V54" stroke="#eef7e4" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M26 90 L31 80 H69 L74 90 Z"
        fill={BRASS_DARK}
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M33 83 H64" stroke={BRASS_LIT} strokeWidth="2" strokeLinecap="round" />
      <path d="M30 40 V72 M70 40 V72" stroke={BRASS} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
}

type RelicArtProps = {
  id: RelicId
  className?: string
  /** Not found yet: only its dark shape is shown. */
  isShadow?: boolean
}

export const RelicArt = ({ id, className = '', isShadow = false }: RelicArtProps) => (
  <svg
    viewBox="0 0 100 100"
    aria-hidden="true"
    className={`overflow-visible ${className}`}
    style={
      isShadow
        ? { filter: 'brightness(0)', opacity: 0.16 }
        : { filter: 'drop-shadow(0 2px 2px rgb(20 10 4 / 0.45))' }
    }
  >
    {DRAWINGS[id]}
  </svg>
)
