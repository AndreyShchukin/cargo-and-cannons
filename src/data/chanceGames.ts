import type { RivalSkill } from './tavernGames.ts'

// --- Morra: fingers and bluff.

/** Points that win a match of morra. */
export const MORRA_GOAL = 4

/** Where a sailor's eyes go before he throws out his fingers. */
export const GLANCES = ['left', 'right', 'up'] as const

export type Glance = (typeof GLANCES)[number]

/**
 * `tell`: how often his glance gives his fingers away. `heed`: how often he reckons
 * with what the player has been showing; otherwise he guesses blindly.
 */
export const RIVAL_FACES = {
  boy: { tell: 0.9, heed: 0 },
  sailor: { tell: 0.6, heed: 0.45 },
  boatswain: { tell: 0.4, heed: 0.9 },
} as const satisfies Record<RivalSkill, { tell: number; heed: number }>

/** Dice games level after the last turn go on, a turn each, but no more than this many times. */
export const EXTRA_TURNS = 3

// --- Zara: three dice and a number called beforehand.

/** Turns each side has at zara. */
export const ZARA_TURNS = 3

/** How many times dice may be picked up and thrown again to reach the number called. */
export const ZARA_RETHROWS = 3

/** What a called number is worth: the rarer, the dearer. */
export const ZARA_WORTH: Readonly<Record<number, number>> = {
  3: 14,
  4: 8,
  5: 6,
  6: 5,
  7: 4,
  8: 3,
  9: 3,
  10: 3,
  11: 3,
  12: 3,
  13: 3,
  14: 4,
  15: 5,
  16: 6,
  17: 8,
  18: 14,
}

// --- The game of sevens: a board of rooms and two dice.

/** Counters each side starts with. */
export const SEVENS_COUNTERS = 12

/** Turns each side has at sevens. */
export const SEVENS_TURNS = 4

/** Throws one may make in a turn; only the first is a must. */
export const SEVENS_THROWS = 3

/**
 * How dice players think: `slip` is how often they do the first thing that comes
 * to mind instead of weighing it.
 */
export const RIVAL_HEADS = {
  boy: { slip: 1 },
  sailor: { slip: 0.4 },
  boatswain: { slip: 0 },
} as const satisfies Record<RivalSkill, { slip: number }>
