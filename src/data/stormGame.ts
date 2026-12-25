/** The storm played live: how the ship answers, what waves come at her and how long it blows. */

/** Half the width of the water she has to move in, yards from its middle. */
export const STORM_ROOM = 58

/** The ship: yards a second ahead, the furthest she can be turned from her course (radians), and how quickly she comes round. */
export const STORM_SHIP = { speed: 45, turn: 0.95, answers: 3.2 } as const

/** Holding fast: seconds before every man has a grip, and how much of the helm is left meanwhile. */
export const HOLDING = { seconds: 0.25, helm: 0.15 } as const

/**
 * The waves. A breaker leaves one opening, a beam sea must be met with the
 * bow, a giant fills the whole sea and must be met straight and holding fast.
 */
export const BREAKER = {
  /** Half the opening, for the middle of the ship: at the first of the storm and at its height. */
  opening: { first: 25, last: 17 },
  /**
   * How far from the middle the opening lies: enough that nobody gets through by
   * doing nothing, and never so far that it cannot be reached from the last wave.
   */
  aside: { min: 28, max: 44 },
} as const
export const BEAM_SEA = {
  /** Where it comes from, radians off her course. */
  bearing: 0.9,
  /** How far off the wave her bow may point and still cut it. */
  slack: 0.45,
  /** How many may strike before one takes a man: the first only batters her side. */
  warnings: 1,
} as const
export const GIANT = {
  /** How far off her course she may lie and still climb it. */
  slack: 0.22,
} as const

export type WaveKind = 'breaker' | 'beam' | 'giant'
export const WAVE_KINDS = ['breaker', 'beam', 'giant'] as const satisfies readonly WaveKind[]

/** Seconds each wave is seen before it strikes. */
export const WAVE_WARNING = 5

/** When the first wave strikes, how many come, and the seconds between them: early on and at the height of the storm. */
export const STORM_COURSE = { first: 5.5, waves: 12, gap: { first: 4.3, last: 2.9 }, calm: 2.5 } as const
