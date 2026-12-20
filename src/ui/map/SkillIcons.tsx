/** Small inked emblems for the captain's skills, drawn on a 20-unit square centred on 0. */
import type { ReactNode } from 'react'
import type { SkillId } from '../../data/skills.ts'

/** Fills follow the medal that holds the emblem: it sets these colours for its state. */
const PAPER = 'var(--skill-paper, #efe1bd)'
const GOLD = 'var(--skill-gold, #d9a441)'
const BRICK = 'var(--skill-brick, #8a3a1e)'

/** The lines of each emblem; stroke and fill colours come from the node that holds it. */
const EMBLEMS = {
  // merchant
  haggler: (
    <>
      <ellipse cx="0" cy="2" rx="7" ry="5" style={{ fill: GOLD }} />
      <ellipse cx="0" cy="-1" rx="7" ry="5" style={{ fill: GOLD }} />
      <ellipse cx="0" cy="-1" rx="3.5" ry="2.4" />
    </>
  ),
  dealer: (
    <>
      <path d="M0 -8 V7 M-4 7 H4 M-7 -5 H7" />
      <path d="M-7 -5 L-9.5 1 H-4.5 Z M7 -5 L4.5 1 H9.5 Z" style={{ fill: PAPER }} />
    </>
  ),
  marketWise: (
    <>
      <circle cx="-2" cy="-2" r="5" style={{ fill: PAPER }} />
      <path d="M2 2 L8 8" strokeWidth="2" />
    </>
  ),
  wellConnected: (
    <>
      <circle cx="0" cy="-2" r="5.5" style={{ fill: BRICK }} />
      <path d="M-3 3 L-5 9 L-1 7 M3 3 L5 9 L1 7" />
    </>
  ),
  creditworthy: (
    <>
      <path d="M-8 -3 L0 -8 L8 -3 Z" style={{ fill: PAPER }} />
      <path d="M-6 -2 V6 M-2 -2 V6 M2 -2 V6 M6 -2 V6 M-8 7 H8" />
    </>
  ),
  masterCraft: (
    <>
      <path d="M-7 8 L3 -2" strokeWidth="2" />
      <path d="M0 -5 L5 -9 L9 -5 L5 -1 Z" style={{ fill: PAPER }} />
    </>
  ),
  storekeeper: (
    <>
      <path d="M-5 -8 Q-8 0 -5 8 H5 Q8 0 5 -8 Z" style={{ fill: PAPER }} />
      <path d="M-6.6 -3.5 H6.6 M-6.6 3.5 H6.6" />
    </>
  ),
  landlord: (
    <>
      <path d="M-8 -1 L0 -8 L8 -1" />
      <path d="M-6 -2 V8 H6 V-2" style={{ fill: PAPER }} />
      <path d="M-1.5 8 V3 H1.5 V8" />
    </>
  ),
  goodMaster: (
    <>
      <path d="M-7 -7 H4 V8 H-7 Z" style={{ fill: PAPER }} />
      <path d="M-4.5 -3 H1.5 M-4.5 0 H1.5 M-4.5 3 H0" strokeWidth="1" />
      <path d="M8 -9 L2 5" />
    </>
  ),
  usurer: (
    <>
      <ellipse cx="0" cy="6" rx="6" ry="2.5" style={{ fill: GOLD }} />
      <ellipse cx="0" cy="2" rx="6" ry="2.5" style={{ fill: GOLD }} />
      <ellipse cx="0" cy="-2" rx="6" ry="2.5" style={{ fill: GOLD }} />
      <ellipse cx="0" cy="-6" rx="6" ry="2.5" style={{ fill: GOLD }} />
    </>
  ),
  customsFriend: (
    <>
      <path d="M-3 -8 H3 V-2 H-3 Z" style={{ fill: PAPER }} />
      <path d="M-8 -2 H8 V3 H-8 Z" style={{ fill: BRICK }} />
      <path d="M-7 7 H7" />
    </>
  ),
  priceSense: (
    <>
      <path d="M-6 -6 H4 V8 H-6 Z" style={{ fill: PAPER }} />
      <path d="M4 -3 Q9 -3 9 1 Q9 5 4 5 M-6 -3 H4" />
    </>
  ),
  wholesaler: (
    <>
      <path d="M-9 1 H-1 V8 H-9 Z M1 1 H9 V8 H1 Z" style={{ fill: PAPER }} />
      <path d="M-5 -7 H5 V0 H-5 Z" style={{ fill: GOLD }} />
    </>
  ),
  insurer: (
    <>
      <path d="M0 -9 L7 -6 Q7 4 0 9 Q-7 4 -7 -6 Z" style={{ fill: PAPER }} />
      <path d="M0 -4 V5 M-3 2 Q0 6 3 2 M-2 -2 H2" />
    </>
  ),
  guild: (
    <>
      <path d="M-7 -8 H7 V4 L0 9 L-7 4 Z" style={{ fill: BRICK }} />
      <path d="M-3 -3 L0 -6 L3 -3 L0 0 Z" style={{ fill: GOLD }} />
    </>
  ),
  tradingHouse: (
    <>
      <path d="M-8 8 V-2 L0 -6 L8 -2 V8 Z" style={{ fill: PAPER }} />
      <path d="M0 -6 V-10 L4 -9 L0 -8 M-4 1 V4 M0 1 V4 M4 1 V4 M-8 8 H8" />
    </>
  ),
  // sailor
  selfTaught: (
    <>
      <circle cx="0" cy="-7" r="1.6" style={{ fill: PAPER }} />
      <path d="M-1 -5.5 L-5 8 M1 -5.5 L5 8 M-3.3 2.5 H3.3" />
    </>
  ),
  sharpLookout: (
    <>
      <path d="M-8 4 L6 -4" strokeWidth="3.2" />
      <path d="M-8 4 L6 -4" style={{ stroke: PAPER }} strokeWidth="1.2" />
      <path d="M5 -6.5 L8.5 -1" strokeWidth="1.6" />
    </>
  ),
  windCatcher: <path d="M-8 -3 H3 Q7 -3 7 -6 Q7 -9 4 -8 M-8 1 H6 Q9 1 9 4 Q9 7 6 6 M-8 5 H0" />,
  pilot: (
    <>
      <path d="M-8 -2 H8 V7 H-8 Z" style={{ fill: PAPER }} />
      <path d="M-8 -2 Q0 -9 8 -2" style={{ fill: PAPER }} />
      <path d="M-1.5 1 H1.5 V4 H-1.5 Z" style={{ fill: GOLD }} />
    </>
  ),
  oldSalt: <path d="M-9 0 Q-6 -4 -3 0 Q0 4 3 0 Q6 -4 9 0 M-9 5 Q-6 1 -3 5 Q0 9 3 5 Q6 1 9 5" />,
  recruiter: (
    <>
      <path d="M-7 9 Q-7 2 0 2 Q7 2 7 9" style={{ fill: PAPER }} />
      <circle cx="0" cy="-3" r="3.6" style={{ fill: PAPER }} />
      <path d="M-4 -4.5 Q0 -10 4 -4.5 Z" fill="currentColor" />
    </>
  ),
  cleanHold: (
    <>
      <rect x="-8" y="-5" width="16" height="12" rx="1.5" style={{ fill: PAPER }} />
      <path d="M0 -2 V5 M-3.5 1.5 H3.5" style={{ stroke: BRICK }} strokeWidth="1.8" />
    </>
  ),
  roomyHold: (
    <>
      <path d="M-8 -2 H8 V8 H-8 Z" style={{ fill: PAPER }} />
      <path d="M-8 -2 L-4 -7 H4 L8 -2 M-8 3 H8 M0 -2 V8" strokeWidth="1.1" />
    </>
  ),
  thrifty: (
    <>
      <path d="M-9 0 H9 L6 6 H-6 Z" style={{ fill: PAPER }} />
      <path d="M-1 0 V-8 L5 -2 H-1" style={{ fill: PAPER }} />
    </>
  ),
  sailMaster: (
    <>
      <path d="M-2 -9 V8 M-8 8 H6" />
      <path d="M-1 -8 Q8 -2 -1 5 Z" style={{ fill: PAPER }} />
      <path d="M-3 -6 Q-9 0 -3 4 Z" style={{ fill: PAPER }} />
    </>
  ),
  boatswain: (
    <>
      <path d="M-8 2 H2 Q6 2 6 -2 Q6 -6 2 -6 H-2 V2" style={{ fill: GOLD }} />
      <path d="M-8 2 L-9 6 M6 -2 H9" />
    </>
  ),
  cartographer: (
    <>
      <path d="M-8 -6 L-3 -8 L3 -6 L8 -8 V6 L3 8 L-3 6 L-8 8 Z" style={{ fill: PAPER }} />
      <path d="M-3 -8 V6 M3 -6 V8" strokeWidth="1" />
    </>
  ),
  pursers: (
    <>
      <path d="M-6 -8 Q-9 0 -6 8 H6 Q9 0 6 -8 Z" style={{ fill: PAPER }} />
      <path d="M-7.5 0 H7.5 M-3 -4 H3 M-3 4 H3" strokeWidth="1" />
    </>
  ),
  oceanNavigator: (
    <>
      <circle cx="0" cy="1" r="7" style={{ fill: GOLD }} />
      <circle cx="0" cy="1" r="4" />
      <path d="M-6 6 L6 -4 M0 -6 V-9" />
    </>
  ),
  shipwright: (
    <>
      <path d="M-7 8 L4 -3" strokeWidth="2" />
      <path d="M1 -9 Q8 -8 9 -1 L4 -3 Z" style={{ fill: PAPER }} />
    </>
  ),
  fleetAdmiral: (
    <>
      <path d="M-6 8 V-8 M3 8 V-5" />
      <path d="M-6 -8 L1 -6 L-6 -4 Z M3 -5 L9 -3 L3 -1 Z" style={{ fill: BRICK }} />
      <path d="M-9 8 H9" />
    </>
  ),
  // warrior
  gunner: (
    <>
      <path d="M-8 -1.5 L5 -4.5 L5.5 0.5 L-7.5 1.5 Z" fill="currentColor" />
      <circle cx="-3" cy="4" r="3" style={{ fill: PAPER }} />
    </>
  ),
  founder: (
    <>
      <circle cx="-4" cy="5" r="3.2" fill="currentColor" />
      <circle cx="3" cy="5" r="3.2" fill="currentColor" />
      <circle cx="-0.5" cy="-1" r="3.2" fill="currentColor" />
    </>
  ),
  boarder: (
    <>
      <path d="M-6 8 L7 -8" strokeWidth="1.8" />
      <path d="M-8 2 L-2 8" strokeWidth="1.6" />
      <path d="M7 -8 Q9 -3 5 -3" />
    </>
  ),
  carpenter: (
    <>
      <path d="M-7 7 L4 -4" strokeWidth="2" />
      <path d="M1 -7 L4 -4 L7 -7 M3 -9 L8 -4" />
      <path d="M-8 -4 H0 V0 H-8 Z" style={{ fill: PAPER }} />
    </>
  ),
  privateer: (
    <>
      <path d="M-8 -1 H8 V7 H-8 Z" style={{ fill: PAPER }} />
      <path d="M-8 -1 Q0 -8 8 -1" style={{ fill: GOLD }} />
      <path d="M-1.5 1 H1.5 V4 H-1.5 Z" fill="currentColor" />
    </>
  ),
  slippery: <path d="M-9 4 Q-2 -6 8 -3 M4 -7 L8 -3 L4 1 M-9 8 Q-1 0 6 2" />,
  parley: (
    <>
      <path d="M-6 -8 H6 V6 Q6 8 4 8 H-8 Q-6 8 -6 6 Z" style={{ fill: PAPER }} />
      <path d="M-3 -4 H3 M-3 -1 H3 M-3 2 H1" strokeWidth="1" />
    </>
  ),
  pardoned: (
    <>
      <path d="M-8 6 L-8 -4 L-4 0 L0 -7 L4 0 L8 -4 L8 6 Z" style={{ fill: GOLD }} />
      <path d="M-8 6 H8" />
    </>
  ),
  bountyHunter: (
    <>
      <path d="M-6 9 V-9" strokeWidth="1.6" />
      <path d="M-6 -8 L8 -4.5 L-6 -1 Z" style={{ fill: BRICK }} />
    </>
  ),
  dreaded: (
    <>
      <path d="M-6 0 Q-6 -8 0 -8 Q6 -8 6 0 Q6 3 3 4 V7 H-3 V4 Q-6 3 -6 0 Z" style={{ fill: PAPER }} />
      <circle cx="-2.5" cy="-1.5" r="1.6" fill="currentColor" />
      <circle cx="2.5" cy="-1.5" r="1.6" fill="currentColor" />
    </>
  ),
  loader: (
    <>
      <path d="M-9 -7 L5 7" strokeWidth="1.6" />
      <circle cx="5" cy="-4" r="3.5" style={{ fill: BRICK }} />
      <path d="M-9 -7 L-6 -9" />
    </>
  ),
  topmen: (
    <>
      <path d="M0 9 V-9 M-6 -4 H6 M-5 3 H5" />
      <path d="M-3 -7 H3 V-4 H-3 Z" style={{ fill: PAPER }} />
    </>
  ),
  tactician: (
    <>
      <path d="M-8 6 Q-2 -4 6 -6 M3 -9 L6 -6 L3 -3" />
      <path d="M-8 -6 Q-2 2 6 4 M3 1 L6 4 L3 7" style={{ stroke: BRICK }} />
    </>
  ),
  ironDiscipline: (
    <>
      <circle cx="-3.5" cy="0" r="4" />
      <circle cx="3.5" cy="0" r="4" />
      <path d="M-9 0 H-7.5 M7.5 0 H9" strokeWidth="2" />
    </>
  ),
  flagship: (
    <>
      <path d="M-6 9 V-9" strokeWidth="1.6" />
      <path d="M-6 -9 H8 L4 -4.5 L8 0 H-6 Z" style={{ fill: BRICK }} />
      <circle cx="0" cy="-4.5" r="1.6" style={{ fill: GOLD }} />
    </>
  ),
} as const satisfies Record<SkillId, ReactNode>

/** Stroke defaults for every emblem; the colour is the holder's `color`. */
const INK = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

type SkillIconProps = {
  skill: SkillId
  className?: string
  /** Only the emblem's lines, to sit inside another drawing (a medal) on its 20-unit grid. */
  bare?: boolean
}

export const SkillIcon = ({ skill, className, bare = false }: SkillIconProps) =>
  bare ? (
    <g {...INK}>{EMBLEMS[skill]}</g>
  ) : (
    <svg viewBox="-10 -10 20 20" className={className} {...INK} aria-hidden="true">
      {EMBLEMS[skill]}
    </svg>
  )
