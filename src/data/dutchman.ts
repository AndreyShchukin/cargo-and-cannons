/** The Flying Dutchman: how rarely she is met, what waits on her deck, and what her letters are worth. */

/** Miles from any shore where she sails. */
export const DUTCHMAN_OFFSHORE = 60

/** Chance to meet her on a day out there once the seas have been quiet, and how it grows with each day more. */
export const DUTCHMAN_CHANCE = 0.012
export const DUTCHMAN_CHANCE_STEP = 0.0001

/** Her deck in yards: half its length, half its width, and how high the quarterdeck stands past the steps. */
export const DECK = { long: 40, wide: 9.5, aft: -20, steps: 3.5, rise: 2.4 } as const

/** Where the captain comes aboard, and how close to it is close enough. */
export const PLANK = { x: 8.6, y: 16, reach: 3.4 } as const

/** Masts, the hatch and the boat: what must be walked around. */
export const OBSTACLES = [
  { kind: 'mast', x: 0, y: -13, reach: 1 },
  { kind: 'mast', x: 0, y: 4, reach: 1.1 },
  { kind: 'mast', x: 0, y: 25, reach: 0.9 },
  { kind: 'hatch', x: 0, y: -4.5, reach: 2.6 },
  { kind: 'boat', x: 0, y: 14, reach: 2.6 },
  { kind: 'wheel', x: 0, y: -29, reach: 1.1 },
] as const

/** Her old captain at the wheel. */
export const HELMSMAN = { x: 0, y: -32, reach: 3.2, seconds: 1.8 } as const

/** Deck lamps that still burn: no shade comes into their light. */
export const LAMPS = [
  { x: -6.4, y: 28 },
  { x: 6.8, y: 0 },
  { x: -6.2, y: -26 },
] as const
export const LAMP_REACH = 4.4

/** Seconds until dawn, how long before it the crew is warned, and seconds from dawn until she is gone. */
export const NIGHT = 95
export const DAWN_WARNING = 20
export const FADING = 9

/** Letters the dead hold out, how many wake the old captain, and what his own letter counts for beside theirs. */
export const LETTERS = 12
export const LETTERS_TO_CAPTAIN = 8
export const CAPTAINS_LETTER = 3
export const ALL_LETTERS = LETTERS + CAPTAINS_LETTER

/** The captain aboard: yards a second, the share of it with the lantern held high, seconds and nearness to take a letter. */
export const BOARDER = { speed: 8.5, lit: 0.62, seconds: 1, reach: 2.4 } as const

/** The lantern held high: how far and how wide (radians either side) it shines, seconds of oil and seconds to gather it again, and the least to light it afresh. */
export const LANTERN = {
  range: 15,
  half: 0.55,
  oil: 6,
  refill: 13,
  relight: 0.25,
  near: 6.5,
} as const

/** Shades: how many at first, when more come, yards a second drifting and hunting, how near they sense and touch, seconds of light they bear, seconds they stay away. */
export const SHADE = {
  first: 3,
  more: [18, 38, 60],
  drift: 2.6,
  hunt: 6.1,
  sense: 17,
  touch: 1.6,
  bears: 1.1,
  away: 6,
} as const

/** Warmth, of 100: what a touch takes, what the fog takes in a second, what a lamp gives back; and seconds after a touch that none can follow. */
export const WARMTH = { full: 100, touch: 25, fog: 0.3, lamp: 7, grace: 1.6 } as const

/** Her bell: seconds between, of warning, seconds the gust keeps the lantern out, and how it quickens the shades. */
export const BELL = {
  every: { min: 19, max: 26 },
  warning: 1.8,
  seconds: 3.5,
  haste: 1.35,
} as const

/** Share of the letters lost when the captain is caught by the cold or the dawn. */
export const SOAKED = 0.5

/** What all the letters are worth to those who waited for them, beside a chest of treasure; and the experience. */
export const LETTERS_WORTH = 1
export const LETTERS_XP = 350

/** Miles by sea to the port the letters are for. */
export const POST_VOYAGE = { min: 250, max: 1800 } as const

/** Days with the letters aboard before they begin to whisper. */
export const WHISPER_DAYS = 3

/** Breaking a seal: the chance of a bill of exchange in it, its worth and the loss otherwise, as shares of all the letters. */
export const SEAL = { luck: 0.5, bill: 0.3, loss: 0.2 } as const
