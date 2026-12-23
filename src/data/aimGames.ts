import type { RivalSkill } from './tavernGames.ts'

/** Games of a steady hand: something is sent sliding or rolling along a board. */
export type AimGameId = 'shoveGroat' | 'trouMadame'

export type Arch = {
  /** Middle of the opening. */
  x: number
  /** Half the opening's width. */
  half: number
  points: number
}

/** The board a coin slides or a ball rolls on; lengths in the units of the 3D table. */
export type Course = {
  halfWidth: number
  /** Distance from the middle to where a coin or ball starts. */
  startZ: number
  /** A coin or ball that stops farther out than this is taken off the board. */
  deadZ: number
  radius: number
  /** Speed lost each second. */
  drag: number
  /** Speed of the strongest push. */
  topSpeed: number
  /** Share of speed kept when two of them meet. */
  bounce: number
  /** Sides that throw a ball back; without them a coin falls off. */
  hasRails: boolean
  /** Both players push from the player's end; otherwise each from his own. */
  isSharedEnd: boolean
  /** Gates across the far end. */
  arches: readonly Arch[]
  archZ: number
}

/** Coins or balls each side sends in a match. */
export const SHOTS_EACH = 5

/** Shovegroat: the strips between the lines, by the distance of their edges from the middle. */
export const BEDS = [
  { from: 0, to: 0.4, points: 3 },
  { from: 0.4, to: 1.2, points: 2 },
  { from: 1.2, to: 2, points: 1 },
] as const

/** Thickness of the wood between two gates. */
export const PIER = 0.08

const ARCH_PLAN = [
  { points: 1, half: 0.22 },
  { points: 5, half: 0.16 },
  { points: 2, half: 0.2 },
  { points: 7, half: 0.15 },
  { points: 3, half: 0.18 },
  { points: 10, half: 0.14 },
  { points: 3, half: 0.18 },
  { points: 7, half: 0.15 },
  { points: 2, half: 0.2 },
  { points: 5, half: 0.16 },
  { points: 1, half: 0.22 },
] as const

const ARCADE_WIDTH = ARCH_PLAN.reduce((sum, { half }) => sum + 2 * half + PIER, PIER)

const ARCHES: readonly Arch[] = ARCH_PLAN.map(({ points, half }, index) => ({
  points,
  half,
  x:
    ARCH_PLAN.slice(0, index).reduce((sum, each) => sum + 2 * each.half + PIER, PIER) +
    half -
    ARCADE_WIDTH / 2,
}))

export const COURSES = {
  shoveGroat: {
    halfWidth: 1.6,
    startZ: 2.8,
    deadZ: 2.3,
    radius: 0.24,
    drag: 3.2,
    topSpeed: 6.6,
    bounce: 0.75,
    hasRails: false,
    isSharedEnd: false,
    arches: [],
    archZ: 0,
  },
  trouMadame: {
    halfWidth: ARCADE_WIDTH / 2,
    startZ: 2.7,
    deadZ: 2.2,
    radius: 0.12,
    drag: 0.9,
    topSpeed: 5,
    bounce: 0.6,
    hasRails: true,
    isSharedEnd: true,
    arches: ARCHES,
    archZ: -2.4,
  },
} as const satisfies Record<AimGameId, Course>

/** The widest a shot may be turned from straight ahead, in radians. */
export const WIDEST_AIM = 0.55

/** Nobody's hand is perfectly still, the player's included: how far a shot strays from the intent. */
export const TREMBLE = { aim: 0.012, power: 0.03 }

/** How far off each rival judges a shot, on top of the tremble, and how many shots he weighs up. */
export const RIVAL_EYES = {
  boy: { aim: 0.12, power: 0.4, looks: 2 },
  sailor: { aim: 0.02, power: 0.05, looks: 14 },
  boatswain: { aim: 0.006, power: 0.012, looks: 40 },
} as const satisfies Record<RivalSkill, { aim: number; power: number; looks: number }>
