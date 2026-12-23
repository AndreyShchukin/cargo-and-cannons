import type { RivalSkill } from './tavernGames.ts'

// --- Rimau: two tigers against a crowd of men.

/** Men that stand on the board before the first move. */
export const RIMAU_RING = 8

/** Men in all; the rest are laid out one a turn. */
export const RIMAU_MEN = 22

/** With fewer men than this nobody can shut two tigers in: the tigers have won. */
export const RIMAU_FEWEST = 10

/** Moves in a row, both sides' together, that the tigers last without a man once all are laid out. */
export const RIMAU_HUNGER = 20

type Thinker = {
  /** How many moves ahead he looks. */
  depth: number
  /** How often he moves without thinking. */
  slip: number
}

/** How sailors play for the tigers. */
export const RIVAL_TIGERS = {
  boy: { depth: 1, slip: 0.8 },
  sailor: { depth: 2, slip: 0.52 },
  boatswain: { depth: 2, slip: 0.12 },
} as const satisfies Record<RivalSkill, Thinker>

/** How sailors play for the men. */
export const RIVAL_HUNTERS = {
  boy: { depth: 1, slip: 0.6 },
  sailor: { depth: 2, slip: 0.46 },
  boatswain: { depth: 2, slip: 0.28 },
} as const satisfies Record<RivalSkill, Thinker>

// --- Karuta: tricks with Portuguese cards.

/** Cards dealt to each player. */
export const KARUTA_HAND = 7

/** Hands dealt before the points are compared: each player leads in half of them. */
export const KARUTA_DEALS = 4

export type Cardsharp = {
  /** How many hands of the other's he pictures before playing a card. */
  guesses: number
  /** How often he plays, or bids, without thinking. */
  slip: number
}

export const RIVAL_SHARPS = {
  boy: { guesses: 1, slip: 1 },
  sailor: { guesses: 4, slip: 0.4 },
  boatswain: { guesses: 24, slip: 0 },
} as const satisfies Record<RivalSkill, Cardsharp>

// --- Patolli: a race for cocoa beans.

export const PATOLLI_MEN = 3

/** Cocoa beans each player starts with. */
export const PATOLLI_PURSE = 6

/** Marked beans thrown in place of dice. */
export const PATOLLI_BEANS = 5

/** Squares for a throw by the number of marks that show: five of them count double. */
export const PATOLLI_WORTH = [0, 1, 2, 3, 4, 10] as const

export const RIVAL_GAMBLERS = {
  boy: { slip: 1 },
  sailor: { slip: 0.5 },
  boatswain: { slip: 0 },
} as const satisfies Record<RivalSkill, { slip: number }>
