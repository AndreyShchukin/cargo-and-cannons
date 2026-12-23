import type { RivalSkill } from './tavernGames.ts'

// --- Młynek, the mill: three in a row take a man.

/** Men each side has at the mill. */
export const MILL_MEN = 9

/** A side left with so few men may fly to any empty point. */
export const FLYING_MEN = 3

/** Moves in a row without a capture, both sides' together, after which men are counted. */
export const MILL_QUIET = 30

type Thinker = {
  /** How many moves ahead he looks. */
  depth: number
  /** How often he moves without thinking. */
  slip: number
}

export const RIVAL_MILLERS = {
  boy: { depth: 1, slip: 0.7 },
  sailor: { depth: 1, slip: 0.5 },
  boatswain: { depth: 1, slip: 0.2 },
} as const satisfies Record<RivalSkill, Thinker>

// --- Tablut: a king breaks out of a siege.

/** Moves in a row without a capture, both sides' together, after which nobody has won. */
export const TABLUT_QUIET = 40

/** How sailors besiege a king; breaking out is easier for a beginner, so they think harder. */
export const RIVAL_BESIEGERS = {
  boy: { depth: 1, slip: 0.7 },
  sailor: { depth: 2, slip: 0.4 },
  boatswain: { depth: 2, slip: 0.2 },
} as const satisfies Record<RivalSkill, Thinker>

/** How sailors lead a king out. */
export const RIVAL_KINGS = {
  boy: { depth: 1, slip: 0.9 },
  sailor: { depth: 1, slip: 0.5 },
  boatswain: { depth: 2, slip: 0.3 },
} as const satisfies Record<RivalSkill, Thinker>

// --- Trictrac: a short race with seven men and a stake that can be doubled.

export const TRICTRAC_MEN = 7

/** How many times the stake of one match may be doubled. */
export const TRICTRAC_DOUBLINGS = 2

/**
 * `slip`: how often he moves a man without thinking. `doubt`: how far off he may
 * be when he reckons his chances of winning before a doubling.
 */
export const RIVAL_RACERS = {
  boy: { slip: 0.7, doubt: 0.3 },
  sailor: { slip: 0.42, doubt: 0.15 },
  boatswain: { slip: 0, doubt: 0.04 },
} as const satisfies Record<RivalSkill, { slip: number; doubt: number }>
