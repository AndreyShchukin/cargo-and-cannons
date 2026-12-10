/** Small inked icons for the strip along the top of the map, drawn in the chart's own browns. */
import type { ReactNode } from 'react'

const INK = '#5a3c20'
const PAPER = '#efe1bd'
const GOLD = '#b7791f'

type IconProps = { className?: string }

const Icon = ({
  className = 'h-4 w-4',
  stroke = INK,
  children,
}: IconProps & { stroke?: string; children: ReactNode }) => (
  <svg
    viewBox="-10 -10 20 20"
    className={`shrink-0 ${className}`}
    fill="none"
    stroke={stroke}
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

/** A ducat seen at a slant: purse. */
export const CoinIcon = (props: IconProps) => (
  <Icon {...props}>
    <ellipse cx="0" cy="2" rx="7.5" ry="5.5" fill={GOLD} />
    <ellipse cx="0" cy="-1" rx="7.5" ry="5.5" fill="#d9a441" />
    <ellipse cx="0" cy="-1" rx="4" ry="2.8" strokeWidth="1" />
  </Icon>
)

/** A cask: the hold. */
export const CaskIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-5 -8 Q-8 0 -5 8 H5 Q8 0 5 -8 Z" fill={PAPER} />
    <path d="M-6.6 -3.5 H6.6 M-6.6 3.5 H6.6" />
  </Icon>
)

/** A sailor's head in a knitted cap: the crew. */
export const SailorIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-7 9 Q-7 2 0 2 Q7 2 7 9" fill={PAPER} />
    <circle cx="0" cy="-3" r="3.6" fill={PAPER} />
    <path d="M-4 -4.5 Q0 -10 4 -4.5 Z" fill={INK} />
  </Icon>
)

/** A hull seen from the side: the state of the ship's timbers. */
export const HullIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-9 0 H9 L6 6 H-6 Z" fill={PAPER} />
    <path d="M-1 0 V-8 L5 -2 H-1" fill={PAPER} strokeWidth="1.1" />
  </Icon>
)

/** A cannon on its carriage: guns mounted. */
export const CannonIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-8 -1.5 L5 -4.5 L5.5 0.5 L-7.5 1.5 Z" fill={INK} />
    <circle cx="-3" cy="4" r="3" fill={PAPER} />
    <path d="M6 -4.8 V1" strokeWidth="2" />
  </Icon>
)

/** Navigator: a pair of dividers. */
export const DividersIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="0" cy="-7" r="1.6" fill={PAPER} />
    <path d="M-1 -5.5 L-5 8 M1 -5.5 L5 8 M-3.3 2.5 H3.3" />
  </Icon>
)

/** Merchant: a pair of scales. */
export const ScalesIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M0 -8 V7 M-4 7 H4 M-7 -5 H7" />
    <path d="M-7 -5 L-9.5 1 H-4.5 Z M7 -5 L4.5 1 H9.5 Z" fill={PAPER} strokeWidth="1.1" />
  </Icon>
)

/** A man-of-war's pennant: the navies hunt the player. */
export const PennantIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-6 9 V-9" strokeWidth="1.6" />
    <path d="M-6 -8 L8 -4.5 L-6 -1 Z" fill="#8a3a1e" />
  </Icon>
)

/** An anchor: go into the port. */
export const AnchorIcon = (props: IconProps) => (
  <Icon {...props} stroke="currentColor">
    <circle cx="0" cy="-7" r="2" />
    <path d="M0 -5 V8 M-4 -2 H4 M-7.5 2 Q-7 8 0 8 Q7 8 7.5 2" />
  </Icon>
)

/** A round loaf of ship's bread: the provisions. */
export const BreadIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-8.5 4 Q-9 -6 0 -6 Q9 -6 8.5 4 Z" fill="#d9a441" />
    <path d="M-4 -3.5 L-2 0 M0 -4 L2 -0.5 M4 -3.5 L5.5 -0.5" strokeWidth="1.1" />
    <path d="M-9 4 H9" />
  </Icon>
)

/** A surgeon's chest with a cross on the lid: medicine. */
export const MedicineIcon = (props: IconProps) => (
  <Icon {...props}>
    <rect x="-8" y="-5" width="16" height="12" rx="1.5" fill={PAPER} />
    <path d="M-3 -5 V-7.5 H3 V-5" />
    <path d="M0 -2 V5 M-3.5 1.5 H3.5" stroke="#8a3a1e" strokeWidth="1.8" />
  </Icon>
)

/** Two small sails one behind the other: the player's convoys. */
export const FleetIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-9 5 H1 L-1 8 H-7 Z" fill={PAPER} strokeWidth="1.1" />
    <path d="M-4 5 V-4 L0 3 Z" fill={PAPER} strokeWidth="1.1" />
    <path d="M-1 1 H9 L7 4.5 H1 Z" fill={PAPER} strokeWidth="1.1" />
    <path d="M4 1 V-8 L8 -1 Z" fill={PAPER} strokeWidth="1.1" />
  </Icon>
)

/** A strongbox with a key in its lock: everything the player owns and keeps. */
export const ChestIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d="M-8 -2 H8 V7 H-8 Z" fill={PAPER} />
    <path d="M-8 -2 Q-8 -8 0 -8 Q8 -8 8 -2" fill="#d9c08f" />
    <path d="M-8 -2 H8" />
    <path d="M-1.6 1 H1.6 V4.6 H-1.6 Z" fill={GOLD} strokeWidth="1" />
  </Icon>
)

/** A rolled letter with a red seal: the magistrate's errands. */
export const ScrollIcon = (props: IconProps) => (
  <Icon {...props}>
    <path
      d="M-6 -8 H6 Q8.5 -8 8.5 -5.5 V6 Q8.5 8.5 6 8.5 H-6 Q-8.5 8.5 -8.5 6 V-5.5 Q-8.5 -8 -6 -8 Z"
      fill={PAPER}
    />
    <path d="M-5 -4 H5 M-5 -1 H3" strokeWidth="1.1" />
    <circle cx="3" cy="4.5" r="3" fill="#8a3a1e" stroke="#4a1e0e" strokeWidth="1" />
  </Icon>
)
