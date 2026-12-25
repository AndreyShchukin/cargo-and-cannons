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
      <path d="M9 18 Q5 40 11 44 H37 Q43 40 39 18 Z" fill="#d6bd86" />
      <path d="M8 18 Q24 12 40 18 Q41 21 38 22 Q24 18 10 22 Q7 21 8 18 Z" fill="#c4a56c" />
      <path d="M11 19 Q14 8 24 7 Q34 8 37 19 Q24 15 11 19 Z" fill="#fbf7ec" />
      <g fill="#fbf7ec" strokeWidth="0.6">
        <rect x="27" y="9" width="3" height="3" transform="rotate(12 28.5 10.5)" />
        <rect x="18" y="11" width="2.6" height="2.6" transform="rotate(-10 19.3 12.3)" />
      </g>
      <text
        x="24"
        y="35"
        textAnchor="middle"
        fontSize="7.6"
        fontWeight="700"
        fontFamily="Georgia, serif"
        fill="#5a3a1c"
        stroke="none"
        letterSpacing="0.2"
      >
        ЦУКОР
      </text>
      <path d="M14 39 Q24 41 34 39" fill="none" strokeWidth="0.7" opacity="0.5" />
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
  salt: (
    <>
      <path d="M8 40 L24 12 L40 40 Z" fill="#f4efe2" />
      <path d="M14 30 L24 12 L28 19" fill="none" strokeWidth="0.8" opacity="0.5" />
      <g fill="#fbf7ec" strokeWidth="0.6">
        <rect x="18" y="32" width="3" height="3" transform="rotate(15 19.5 33.5)" />
        <rect x="27" y="28" width="2.6" height="2.6" transform="rotate(-12 28.3 29.3)" />
        <rect x="23" y="22" width="2.4" height="2.4" />
      </g>
      <path d="M6 41 H42" fill="none" stroke="#7a4a22" strokeWidth="2.4" />
      <path d="M34 44 L44 34 M38 44 L44 38" fill="none" stroke="#7a4a22" strokeWidth="1.4" />
    </>
  ),
  fish: (
    <>
      {[16, 30].map((y) => (
        <g key={y}>
          <path
            d={`M8 ${y} Q20 ${y - 9} 32 ${y} Q20 ${y + 9} 8 ${y} Z`}
            fill={y === 16 ? '#8fa0a0' : '#a7b3ae'}
          />
          <path d={`M32 ${y} L41 ${y - 6} L39 ${y} L41 ${y + 6} Z`} fill="#7f948b" />
          <circle cx="13" cy={y - 1} r="1.2" fill="#2f1e0f" stroke="none" />
          <path d={`M18 ${y - 4} Q20 ${y} 18 ${y + 4}`} fill="none" strokeWidth="0.8" />
        </g>
      ))}
      <path d="M24 4 V10 M20 6 Q24 3 28 6" fill="none" stroke="#7a4a22" strokeWidth="1.4" />
      <path d="M6 42 H42" fill="none" stroke="#7a4a22" strokeWidth="2.2" />
    </>
  ),
  furs: (
    <>
      <path
        d="M12 10 Q8 6 10 14 Q6 20 9 30 Q8 40 14 43 Q24 46 34 43 Q40 40 39 30 Q42 20 38 14 Q40 6 36 10 Q24 4 12 10 Z"
        fill="#9a6a3a"
      />
      <path
        d="M16 16 Q24 12 32 16 Q34 28 30 38 Q24 41 18 38 Q14 28 16 16 Z"
        fill="#b88a55"
        strokeWidth="0.8"
      />
      <path
        d="M19 22 l2 2 M26 20 l2 2 M22 30 l2 2 M28 28 l2 2 M20 35 l2 2"
        fill="none"
        strokeWidth="0.8"
        opacity="0.6"
      />
      <path d="M22 43 Q24 47 26 43" fill="none" strokeWidth="1.2" />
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
  ivory: (
    <>
      <path d="M10 42 Q8 22 22 8 Q25 6 26 9 Q16 22 17 42 Z" fill="#efe3c4" />
      <path d="M22 44 Q24 26 37 13 Q40 11 41 14 Q31 28 29 44 Z" fill="#e6d6ae" />
      <path d="M13 34 Q14 24 21 14 M25 36 Q28 26 35 18" fill="none" strokeWidth="0.7" opacity="0.5" />
      <path d="M8 42 H19 M20 44 H31" fill="none" stroke="#7a4a22" strokeWidth="2" />
    </>
  ),
  // A hand of dried leaves tied at the stalks.
  tobacco: (
    <>
      <path d="M24 40 Q10 30 12 8 Q22 16 24 40 Z" fill="#8a5a2c" />
      <path d="M24 40 Q38 30 36 8 Q26 16 24 40 Z" fill="#7a4e26" />
      <path d="M24 42 Q20 24 24 4 Q28 24 24 42 Z" fill="#a06a34" />
      <path d="M24 38 V8 M14 12 Q19 22 23 36 M34 12 Q29 22 25 36" fill="none" strokeWidth="0.7" opacity="0.5" />
      <rect x="19" y="35" width="10" height="4" rx="1" fill={GOLD} />
    </>
  ),
  // Two cast bars and a piece of eight.
  silver: (
    <>
      <path d="M6 38 L10 30 H30 L34 38 Z" fill="#b9bdb8" />
      <path d="M12 30 L16 22 H34 L38 30 Z" fill="#d3d6d0" />
      <path d="M14 33 H28 M19 25 H32" fill="none" stroke="#f4f5f0" strokeWidth="1" />
      <circle cx="36" cy="38" r="7" fill="#c9ccc6" />
      <path d="M36 33.5 V42.5 M31.5 38 H40.5" fill="none" strokeWidth="0.8" opacity="0.6" />
    </>
  ),
  // A dish of the dried crimson insects.
  cochineal: (
    <>
      <path d="M8 28 H40 Q38 42 24 42 Q10 42 8 28 Z" fill="#a8743e" />
      <path d="M11 28 Q24 14 37 28 Z" fill="#8e2a2a" />
      <circle cx="18" cy="24" r="1.4" fill="#c0504a" stroke="none" />
      <circle cx="24" cy="20" r="1.4" fill="#c0504a" stroke="none" />
      <circle cx="29" cy="24" r="1.4" fill="#c0504a" stroke="none" />
      <circle cx="22" cy="26" r="1.2" fill="#5e1a1a" stroke="none" />
      <path d="M12 34 Q24 37 36 34" fill="none" stroke="#e9c98f" strokeWidth="1" />
    </>
  ),
  // A ribbed pod and its beans.
  cocoa: (
    <>
      <path d="M8 22 Q14 8 30 10 Q40 14 34 26 Q24 36 12 32 Q6 28 8 22 Z" fill="#a8642c" />
      <path d="M12 16 Q20 22 32 14 M10 24 Q22 28 34 22 M14 30 Q22 30 30 28" fill="none" strokeWidth="0.8" opacity="0.6" />
      <ellipse cx="22" cy="40" rx="5" ry="3.4" fill="#5a3418" />
      <ellipse cx="33" cy="38" rx="5" ry="3.4" fill="#6a3c1c" />
      <path d="M18 40 H26 M29 38 H37" fill="none" stroke="#c48a52" strokeWidth="0.8" />
    </>
  ),
  // A folded bolt of printed cotton.
  calico: (
    <>
      <path d="M6 30 L24 22 L42 30 L24 38 Z" fill="#e8dcc0" />
      <path d="M6 30 V36 L24 44 V38 Z" fill="#d6c6a0" />
      <path d="M42 30 V36 L24 44 V38 Z" fill="#c9b78e" />
      <circle cx="18" cy="29" r="1.6" fill="#8e2a2a" stroke="none" />
      <circle cx="26" cy="27" r="1.6" fill="#344529" stroke="none" />
      <circle cx="30" cy="32" r="1.6" fill="#8e2a2a" stroke="none" />
      <circle cx="22" cy="33" r="1.6" fill="#344529" stroke="none" />
      <path d="M6 30 L24 14 L42 30" fill="none" strokeWidth="0.8" opacity="0.4" />
    </>
  ),
  // Dark blue dye cakes.
  indigo: (
    <>
      <rect x="7" y="24" width="15" height="13" rx="1.5" fill="#2f3f5e" />
      <rect x="25" y="20" width="15" height="13" rx="1.5" fill="#3b4d70" />
      <rect x="16" y="32" width="15" height="11" rx="1.5" fill="#26344e" />
      <path d="M10 28 H18 M28 24 H36 M19 36 H27" fill="none" stroke="#7a8db0" strokeWidth="0.9" />
    </>
  ),
  // A sack of roasted beans.
  coffee: (
    <>
      <path d="M12 16 Q10 30 12 42 H36 Q38 30 36 16 Z" fill="#c9a877" />
      <path d="M12 16 Q24 10 36 16 Q24 22 12 16 Z" fill="#5a3418" />
      <ellipse cx="20" cy="15" rx="2.6" ry="1.8" fill="#3e2210" stroke="none" />
      <ellipse cx="27" cy="16" rx="2.6" ry="1.8" fill="#3e2210" stroke="none" />
      <path d="M17 26 H31 M17 31 H31" fill="none" strokeWidth="0.8" opacity="0.6" />
    </>
  ),
  // Cinnamon quills and a clove.
  fineSpices: (
    <>
      <path d="M8 36 L30 10 L35 14 L13 40 Z" fill="#9a5a2a" />
      <path d="M14 40 L36 16 L40 20 L18 44 Z" fill="#b06c34" />
      <path d="M11 37 L32 12 M16 41 L38 18" fill="none" stroke="#e0a868" strokeWidth="0.8" />
      <circle cx="36" cy="36" r="3" fill="#4a2a14" />
      <path d="M36 39 V45" fill="none" stroke="#4a2a14" strokeWidth="1.6" />
    </>
  ),
  // Two skeins of raw silk on a folded bolt.
  silk: (
    <>
      <path d="M6 34 L24 27 L42 34 L24 41 Z" fill="#c9a06a" />
      <path d="M6 34 V38 L24 45 V41 Z" fill="#b08654" />
      <path d="M42 34 V38 L24 45 V41 Z" fill="#9e7646" />
      <path d="M10 22 Q16 10 22 22 Q16 30 10 22 Z" fill="#e8d4a8" />
      <path d="M26 20 Q32 8 38 20 Q32 28 26 20 Z" fill="#d8b878" />
      <path d="M12 22 Q16 14 20 22 M28 20 Q32 12 36 20" fill="none" strokeWidth="0.7" opacity="0.6" />
      <path d="M14 31 Q24 35 34 31" fill="none" stroke="#f0dca8" strokeWidth="0.9" />
    </>
  ),
  // A blue-and-white Ming jar.
  porcelain: (
    <>
      <path d="M18 8 H30 V12 Q38 16 38 28 Q38 40 30 44 H18 Q10 40 10 28 Q10 16 18 12 Z" fill={PARCHMENT} />
      <path d="M18 12 H30" fill="none" strokeWidth="1" />
      <path d="M13 24 Q18 20 24 24 Q30 28 35 24" fill="none" stroke="#3b4d70" strokeWidth="1.6" />
      <path d="M14 32 Q19 36 24 32 Q29 28 34 32" fill="none" stroke="#3b4d70" strokeWidth="1.6" />
      <circle cx="24" cy="28" r="2" fill="#3b4d70" stroke="none" />
      <path d="M16 40 H32" fill="none" stroke="#3b4d70" strokeWidth="1" />
    </>
  ),
  // A cask of white ash salt with its lid off, and a charred log.
  potash: (
    <>
      <path d="M12 20 Q9 32 13 43 H33 Q37 32 34 20 Z" fill="#8a5a2e" />
      <path d="M11 26 H35 M11.6 38 H34.4" fill="none" stroke="#3d2410" strokeWidth="2.2" />
      <path d="M12 20 Q15 11 23 9 Q31 11 34 20 Q23 24 12 20 Z" fill="#ece8dc" />
      <path d="M17 17 L20 14 M24 13 L28 17 M21 19 H25" fill="none" strokeWidth="0.8" opacity="0.5" />
      <path d="M33 41 L43 35 L45 38 L35 45 Z" fill="#4a3a2c" />
      <path d="M37 41 L41 38.5" fill="none" stroke="#b5482a" strokeWidth="1.2" />
    </>
  ),
  // A lidless wooden tankard under its foam.
  beer: (
    <>
      <path d="M32 20 H38 Q43 20 43 26 V31 Q43 37 37 37 H32 V32.5 H36 Q38.5 32.5 38.5 30 V27 Q38.5 24.5 36 24.5 H32 Z" fill="#7a4a22" />
      <path d="M10 15 L8 43 H34 L32 15 Z" fill="#b07a45" />
      <path d="M16.5 17 L15.5 43 M25.5 17 L26.5 43" fill="none" strokeWidth="0.7" opacity="0.6" />
      <path d="M9.4 24 H32.6 M8.6 37 H33.4" fill="none" stroke="#3d2410" strokeWidth="2.2" />
      <path d="M8 16 Q6 10 12 10 Q14 5 20 7 Q26 4 29 9 Q36 10 34 16 Q31 19 28 16.5 Q26 23 23 17 Q17 19 14 16.5 Q10 19 8 16 Z" fill="#fbf3dc" />
    </>
  ),
  // Two split cod tied by the tails over a pole.
  stockfish: (
    <>
      <path d="M4 9 H44" fill="none" stroke="#7a4a22" strokeWidth="2.6" />
      <path d="M12 7 L20 7 L17.5 14 Q24 26 16 43 Q8 26 14.5 14 Z" fill="#d9c08c" />
      <path d="M28 7 L36 7 L33.5 14 Q40 26 32 43 Q24 26 30.5 14 Z" fill="#cbae76" />
      <path d="M16 15 V38 M32 15 V38" fill="none" strokeWidth="0.8" opacity="0.6" />
      <path d="M13.4 22 L16 24 L18.8 22 M13 28 L16 30 L19 28 M29.4 22 L32 24 L34.8 22 M29 28 L32 30 L35 28" fill="none" strokeWidth="0.7" opacity="0.55" />
      <path d="M13.5 11.5 H18.5 M29.5 11.5 H34.5" fill="none" stroke={PARCHMENT} strokeWidth="1.8" />
    </>
  ),
  // Round ship's biscuits, pricked all over.
  biscuit: (
    <>
      <path d="M8 34 V39 Q17 46 30 41 V36 Z" fill="#b98a4e" />
      <ellipse cx="19" cy="34" rx="12" ry="6.5" fill="#d6ab6a" />
      <path d="M12 25 V29 Q22 36 33 30 V25 Z" fill="#b98a4e" />
      <ellipse cx="22.5" cy="24.5" rx="11" ry="6" fill="#dfb878" />
      <circle cx="31" cy="16" r="11" fill="#e4c085" />
      <circle cx="31" cy="16" r="8.4" fill="none" strokeWidth="0.7" opacity="0.5" />
      <g fill="#7a4a22" stroke="none">
        {[
          [31, 11.5],
          [27, 14],
          [35, 14],
          [31, 16.5],
          [27, 19],
          [35, 19],
          [31, 21.5],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1" />
        ))}
      </g>
    </>
  ),
  // A dark butt on its cradle and a glass of pale wine.
  sherry: (
    <>
      <path d="M5 40 L9 35 H29 L33 40 Z" fill="#7a4a22" />
      <circle cx="19" cy="23" r="14" fill="#4a3324" />
      <circle cx="19" cy="23" r="10.6" fill="#7d5632" />
      <path d="M13 14.5 V31.5 M19 12.5 V33.5 M25 14.5 V31.5" fill="none" strokeWidth="0.7" opacity="0.6" />
      <circle cx="19" cy="28" r="1.8" fill={GOLD} strokeWidth="0.8" />
      <path d="M33 22 H43 Q44 32 38 33 Q32 32 33 22 Z" fill={PARCHMENT} />
      <path d="M33.2 26 H42.8 Q42.4 31.6 38 32 Q33.6 31.6 33.2 26 Z" fill="#d99a3a" strokeWidth="0.8" />
      <path d="M38 33 V42 M34 43 H42" fill="none" strokeWidth="1.6" />
    </>
  ),
  // A tall sugar loaf, half out of its blue paper.
  refinedSugar: (
    <>
      <path d="M24 4 Q29 4 31 13 L37 40 Q24 46 11 40 L17 13 Q19 4 24 4 Z" fill="#fbf7ec" />
      <path d="M20 11 Q17 22 15.5 33" fill="none" strokeWidth="0.8" opacity="0.4" />
      <path d="M14 27 L20 31 L25 26 L30 31 L34.4 27 L38 41 Q24 48 10 41 Z" fill="#4d6680" />
      <path d="M20 31 L18.5 43.5 M30 31 L31 43" fill="none" strokeWidth="0.8" opacity="0.6" />
      <g fill="#fbf7ec" strokeWidth="0.8">
        <rect x="37" y="36" width="5" height="5" transform="rotate(14 39 38)" />
        <rect x="40" y="41" width="4" height="4" transform="rotate(-10 42 43)" />
      </g>
    </>
  ),
  // Folded lengths of deep blue broadcloth under a lead seal.
  dyedCloth: (
    <>
      <path d="M7 31 H37 Q42 31 42 36.5 Q42 42 37 42 H7 Q10 36.5 7 31 Z" fill="#2f3f5e" />
      <path d="M7 20 H37 Q42 20 42 25.5 Q42 31 37 31 H7 Q10 25.5 7 20 Z" fill="#3b4d70" />
      <path d="M7 9 H37 Q42 9 42 14.5 Q42 20 37 20 H7 Q10 14.5 7 9 Z" fill="#4f6690" />
      <path d="M11 14.5 H37 M11 25.5 H37 M11 36.5 H37" fill="none" stroke="#8fa3c8" strokeWidth="0.9" />
      <path d="M22 9 V42 M27 9 V42" fill="none" stroke={GOLD} strokeWidth="1.6" />
      <circle cx="24.5" cy="25.5" r="4.6" fill="#b9bdb8" />
      <path d="M22.6 25.5 H26.4 M24.5 23.6 V27.4" fill="none" strokeWidth="0.9" />
    </>
  ),
  // A hanging on its rod: a tree and a deer in a flowered border.
  tapestry: (
    <>
      <path d="M4 7 H44" fill="none" stroke="#7a4a22" strokeWidth="2.8" />
      <path d="M8 8 H40 V41 H8 Z" fill="#8a3a2a" />
      <path d="M12.5 12.5 H35.5 V36.5 H12.5 Z" fill="#d9c08c" strokeWidth="1" />
      <path d="M12.5 30 Q20 26 27 30 Q32 32 35.5 29 V36.5 H12.5 Z" fill="#6d7a45" strokeWidth="0.8" />
      <path d="M19 30 V22" fill="none" stroke="#5a3a1c" strokeWidth="1.8" />
      <circle cx="19" cy="19" r="4.6" fill="#55683a" strokeWidth="0.9" />
      <path d="M26 32 V28 H31.4 V32 M31 28 L32.6 23.6 M32.4 24 L30.6 21 M32.6 23.6 L34.4 21" fill="none" stroke="#7a4a22" strokeWidth="1.7" />
      <g fill={GOLD} stroke="none">
        {[12, 18, 24, 30, 36].map((x) => (
          <g key={x}>
            <circle cx={x} cy="10.3" r="1.1" />
            <circle cx={x} cy="38.8" r="1.1" />
          </g>
        ))}
        {[17, 24.5, 32].map((y) => (
          <g key={y}>
            <circle cx="10.3" cy={y} r="1.1" />
            <circle cx="37.7" cy={y} r="1.1" />
          </g>
        ))}
      </g>
      <path d="M10 41 V45 M15 41 V45 M20 41 V45 M25 41 V45 M30 41 V45 M35 41 V45 M39 41 V45" fill="none" stroke={GOLD} strokeWidth="1.3" />
    </>
  ),
  // An open sack of grey ash lumps.
  soda: (
    <>
      <path d="M10 19 Q5 32 9 43 H39 Q43 32 38 19 Z" fill="#b89a6a" />
      <path d="M14 26 Q12 34 14 40 M34 26 Q36 34 34 40" fill="none" strokeWidth="0.9" opacity="0.5" />
      <path d="M10 19 L14 11 L21 13 L25 7 L32 12 L38 19 Q24 25 10 19 Z" fill="#c3c0b4" />
      <path d="M14 11 L17 17 L21 13 M25 7 L26 15 L32 12 M17 17 L26 15 L33 18" fill="none" strokeWidth="0.9" />
      <path d="M8.6 19 Q24 27 39.4 19 L38.6 23.4 Q24 31 9.2 23.4 Z" fill="#d3b98a" />
    </>
  ),
  // A two-handled oil jar and an olive sprig.
  oliveOil: (
    <>
      <path d="M17 12 Q8 12 10 22 M29 12 Q38 12 36 22" fill="none" strokeWidth="4.4" />
      <path d="M17 12 Q8 12 10 22 M29 12 Q38 12 36 22" fill="none" stroke="#b5653a" strokeWidth="2.2" />
      <path d="M17 7 H29 L28 14 Q38 21 36 31 Q34 41 27 44 H19 Q12 41 10 31 Q8 21 18 14 Z" fill="#b5653a" />
      <path d="M16 5 H30 V9 H16 Z" fill="#cf8250" />
      <path d="M10.4 25 Q23 30 35.8 25" fill="none" stroke={GOLD} strokeWidth="1.6" />
      <path d="M14 22 Q15 18 19 16.6" fill="none" stroke="#e2a87c" strokeWidth="1.5" />
      <path d="M25 41 Q35 40 44 31" fill="none" stroke="#5a3a1c" strokeWidth="1.5" />
      <path d="M34 38 Q34 31 39 28 Q40 34 36 37 Z M38 36.6 Q43 41 46 39 Q43 34 39 35 Z" fill="#6d7a45" strokeWidth="0.9" />
      <ellipse cx="31" cy="42.4" rx="3.2" ry="2.5" fill="#55603a" strokeWidth="0.9" />
      <ellipse cx="38" cy="42.4" rx="3" ry="2.4" fill="#55603a" strokeWidth="0.9" />
    </>
  ),
  // Three stamped bars, stacked.
  soap: (
    <>
      <path d="M4 30 L9 25 H24 V38 L20 42 H4 Z" fill="#a9a467" />
      <path d="M4 30 H20 V42 H4 Z" fill="#c4bf82" />
      <path d="M20 30 L24 25" fill="none" />
      <path d="M25 30 L30 25 H45 V37 L41 42 H25 Z" fill="#a9a467" />
      <path d="M25 30 H41 V42 H25 Z" fill="#c4bf82" />
      <path d="M41 30 L45 25" fill="none" />
      <path d="M14 13 L19 8 H36 V21 L31 26 H14 Z" fill="#b8b377" />
      <path d="M14 13 H31 V26 H14 Z" fill="#d6d196" />
      <path d="M31 13 L36 8" fill="none" />
      <path d="M17.5 16 H27.5 V23 H17.5 Z M22.5 16.8 V22.2 M20 19.5 H25" fill="none" strokeWidth="0.9" opacity="0.7" />
    </>
  ),
  // A stemmed goblet and a small flask.
  glass: (
    <>
      <path d="M7 6 H27 Q27 22 17 23 Q7 22 7 6 Z" fill="#cfdcd8" />
      <path d="M8.2 13 H25.8 Q24.6 21.6 17 22 Q9.4 21.6 8.2 13 Z" fill="#8a3a2a" strokeWidth="0.8" />
      <circle cx="17" cy="26" r="3" fill="#dfe8e4" />
      <path d="M15.8 29 H18.2 V38 H15.8 Z" fill="#cfdcd8" />
      <path d="M8 42 Q9 38 17 38 Q25 38 26 42 Z" fill="#cfdcd8" />
      <path d="M10.4 8.6 Q10.4 12 11.4 15" fill="none" stroke="#fff" strokeWidth="1.5" />
      <path d="M34 14 H40 V22 Q46 26 45 34 Q44 42 37 42 Q30 42 29 34 Q28 26 34 22 Z" fill="#b5cac4" />
      <path d="M33 12 H41 V15 H33 Z" fill={GOLD} />
      <path d="M32.4 29 Q32 34 34 37" fill="none" stroke="#fff" strokeWidth="1.6" />
      <path d="M29 32 Q37 35 45 32" fill="none" stroke={GOLD} strokeWidth="1.3" />
    </>
  ),
  // A carpet half unrolled, with a medallion and a fringe.
  carpets: (
    <>
      <path d="M11 14 H40 V40 H11 Z" fill="#8a3a2a" />
      <path d="M15 18 H36 V36 H15 Z" fill="#33435f" strokeWidth="1" />
      <path d="M25.5 19.5 L33 27 L25.5 34.5 L18 27 Z" fill={GOLD} strokeWidth="1" />
      <path d="M25.5 23 L29.5 27 L25.5 31 L21.5 27 Z" fill="#8a3a2a" strokeWidth="0.8" />
      <path d="M16.5 19.5 L19.5 19.5 L16.5 22.5 Z M34.5 34.5 L31.5 34.5 L34.5 31.5 Z M16.5 34.5 L16.5 31.5 L19.5 34.5 Z M34.5 19.5 V22.5 L31.5 19.5 Z" fill={PARCHMENT} stroke="none" />
      <path d="M12 41 V45 M16 41 V45 M20 41 V45 M24 41 V45 M28 41 V45 M32 41 V45 M36 41 V45 M39.4 41 V45" fill="none" stroke={PARCHMENT} strokeWidth="1.4" />
      <path d="M8 5 H43 V15 H8 Z" fill="#a04a34" />
      <path d="M14 5 V15 M37 5 V15" fill="none" stroke={GOLD} strokeWidth="1.6" />
      <ellipse cx="8" cy="10" rx="3.4" ry="5" fill="#33435f" />
      <path d="M8 7.4 Q10 10 8 12.4 Q6.4 10.6 8 9.4" fill="none" stroke={GOLD} strokeWidth="0.9" />
    </>
  ),
  // A bolt of black velvet, its end falling in soft folds.
  velvet: (
    <>
      <path d="M8 13 H40 V24 H8 Z" fill="#33282e" />
      <path d="M14 22 H37 Q40 32 37 43 Q33 39 30 43 Q26 39 23 43 Q19 39 15 43 Q11 32 14 22 Z" fill="#453640" />
      <path d="M19 24 Q17 32 19 38 M26 24 Q25 32 26.6 38 M33 24 Q34 32 33 38" fill="none" stroke="#7d6673" strokeWidth="1.7" />
      <path d="M11 16.4 H36" fill="none" stroke="#7d6673" strokeWidth="1.4" />
      <path d="M22.6 29 Q22.6 26 20.4 26 M29.6 33 Q29.6 30 31.6 30" fill="none" stroke={GOLD} strokeWidth="1" />
      <ellipse cx="40" cy="18.5" rx="3.4" ry="5.5" fill="#5a4751" />
      <ellipse cx="40" cy="18.5" rx="1.3" ry="2.2" fill="#8a5a2e" strokeWidth="0.8" />
      <path d="M5 18.5 H8 M43.4 18.5 H46" fill="none" stroke="#8a5a2e" strokeWidth="2.6" />
      <path d="M14 13 V24" fill="none" stroke={GOLD} strokeWidth="1.8" />
    </>
  ),
  // A folded length of printed cotton, flowers on cream.
  chintz: (
    <>
      <path d="M8 34 H40 Q44 38 40 42 H8 Q4 38 8 34 Z" fill="#d9c08c" />
      <path d="M8 26 H40 Q44 30 40 34 H8 Q4 30 8 26 Z" fill="#e6d3a6" />
      <path d="M10 6 H36 L40 26 H8 Z" fill="#f3e6c6" />
      <path d="M13 24 Q15 14 24 16 Q33 18 33 9" fill="none" stroke="#6d7a45" strokeWidth="1.6" />
      <path d="M17 17 Q13 16 13 12 Q17 12 17 17 Z M28 17 Q28 22 33 22 Q33 17 28 17 Z" fill="#6d7a45" strokeWidth="0.7" />
      <g fill="#8a3a2a" strokeWidth="0.8">
        <circle cx="24" cy="10.6" r="3.2" />
        <circle cx="19.6" cy="21.6" r="2.7" />
        <circle cx="33.4" cy="12.6" r="2.4" />
      </g>
      <g fill={GOLD} stroke="none">
        <circle cx="24" cy="10.6" r="1.1" />
        <circle cx="19.6" cy="21.6" r="1" />
        <circle cx="33.4" cy="12.6" r="0.9" />
      </g>
      <path d="M11 30 H37 M11 38 H37" fill="none" stroke="#8a3a2a" strokeWidth="1.5" strokeDasharray="2 2.6" />
    </>
  ),
  // A squat glazed jar with a tied cover, and a small cup.
  arrack: (
    <>
      <path d="M15 14 H27 Q37 19 36 30 Q35 40 28 43 H14 Q7 40 6 30 Q5 19 15 14 Z" fill="#6e5234" />
      <path d="M6 28 Q21 34 36 28 Q36 20 27 14 H15 Q6 20 6 28 Z" fill="#8c6a3e" />
      <path d="M13 6 Q21 2 29 6 L30 14 Q21 17 12 14 Z" fill="#d9c08c" />
      <path d="M12.6 11 Q21 14 29.4 11" fill="none" stroke="#8a3a2a" strokeWidth="2" />
      <path d="M10 26 Q10 20 15 17.6" fill="none" stroke="#c9a56a" strokeWidth="1.7" />
      <path d="M17 21 H26 V29 H17 Z" fill="#f0e6cc" strokeWidth="0.9" />
      <path d="M19 23.6 H24 M21.5 22.4 V27.6 M19.4 26 H23.6" fill="none" strokeWidth="0.8" />
      <path d="M32 35 H45 Q44 43 38.5 43 Q33 43 32 35 Z" fill="#dfe4dc" />
      <ellipse cx="38.5" cy="35" rx="6.5" ry="1.9" fill="#e0c27a" strokeWidth="0.9" />
    </>
  ),
  // A domed black chest with a silver vine and a shell border.
  lacquer: (
    <>
      <path d="M6 22 Q6 9 16 9 H32 Q42 9 42 22 Z" fill="#33262a" />
      <path d="M6 22 H42 V41 H6 Z" fill="#241a1c" />
      <path d="M8.6 25 H39.4 V38.4 H8.6 Z" fill="none" stroke={GOLD} strokeWidth="1.1" />
      <path d="M10 20 Q10 12 17 12 H31 Q38 12 38 20" fill="none" stroke={GOLD} strokeWidth="1.1" />
      <path d="M11 35 Q14 27 19 31 M37 35 Q34 27 29 31" fill="none" stroke="#c9cdc6" strokeWidth="1.3" />
      <g fill="#dfe4dc" stroke="none">
        <circle cx="13.4" cy="29" r="1.5" />
        <circle cx="17" cy="34.6" r="1.3" />
        <circle cx="34.6" cy="29" r="1.5" />
        <circle cx="31" cy="34.6" r="1.3" />
        <circle cx="16" cy="16.6" r="1.2" />
        <circle cx="24" cy="15.4" r="1.4" />
        <circle cx="32" cy="16.6" r="1.2" />
      </g>
      <path d="M21 19 H27 V28 Q24 31 21 28 Z" fill={GOLD} strokeWidth="0.9" />
      <path d="M24 23 V26" fill="none" strokeWidth="1.3" />
      <path d="M6 41 H11 V44 H6 Z M37 41 H42 V44 H37 Z" fill={GOLD} strokeWidth="0.9" />
    </>
  ),
} as const satisfies Record<GoodId, ReactNode>

/** The drawing alone, 48 units square, to stand inside a bigger picture. */
export const GoodDrawing = ({ goodId, transform }: { goodId: GoodId; transform?: string }) => (
  <g
    transform={transform}
    stroke={INK}
    strokeWidth="1.5"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {DRAWINGS[goodId]}
  </g>
)

type GoodIconProps = { goodId: GoodId; className?: string }

export const GoodIcon = ({ goodId, className = 'h-12 w-12' }: GoodIconProps) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <GoodDrawing goodId={goodId} />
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
export const Crates = ({
  level,
  className = 'inline h-4 w-6',
}: {
  level: 0 | 1 | 2 | 3
  className?: string
}) => (
  <svg viewBox="0 0 21 16" className={className} aria-hidden="true">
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

/** A small gabled store house, for goods kept in the warehouse ashore. */
export const StoreIcon = ({
  className = 'h-4 w-4',
}: {
  className?: string
}) => (
  <svg
    viewBox="0 0 24 24"
    className={`${className} shrink-0`}
    aria-hidden="true"
  >
    <path
      d="M3 11 L12 4 L21 11 V20 H3 Z"
      fill="#c9a46a"
      stroke="#5b3a1a"
      strokeWidth="1.5"
    />
    <path
      d="M9 20 V14 H15 V20"
      fill="#7a4a22"
      stroke="#5b3a1a"
      strokeWidth="1.5"
    />
    <path d="M9 14 L15 20 M15 14 L9 20" stroke="#e8d3a8" strokeWidth="1" />
  </svg>
)
