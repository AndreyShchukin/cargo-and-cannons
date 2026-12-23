import type { RivalSkill } from './tavernGames.ts'

// --- Mangala and its kin: seeds sown round a board of pits.

/** One board, four sets of rules: the sultan's ports, Elmina, Manila and Mozambique. */
export const SOWING_IDS = ['mangala', 'oware', 'sungka', 'mpale'] as const

export type SowingId = (typeof SOWING_IDS)[number]

export type SowingBoard = {
  /** Pits of one player. */
  pits: number
  /** Seeds in every pit before the first move. */
  seeds: number
  /** Moves in a row without a capture, both sides' together, after which the match is counted. */
  quiet: number
}

export const SOWING_BOARDS = {
  mangala: { pits: 6, seeds: 4, quiet: 20 },
  oware: { pits: 6, seeds: 4, quiet: 14 },
  sungka: { pits: 7, seeds: 5, quiet: 20 },
  mpale: { pits: 16, seeds: 2, quiet: 20 },
} as const satisfies Record<SowingId, SowingBoard>

/** Seeds taken from the rival that win at mpale: playing to the last one takes too long. */
export const MPALE_GOAL = 24

/** One move sows no more laps than this, so that no sowing goes on for ever. */
export const MOST_LAPS = 24

export type Sower = {
  /** How many moves ahead he counts. */
  depth: number
  /** How often he sows without counting. */
  slip: number
}

export const RIVAL_SOWERS = {
  mangala: {
    boy: { depth: 1, slip: 1 },
    sailor: { depth: 1, slip: 0.5 },
    boatswain: { depth: 2, slip: 0.25 },
  },
  oware: {
    boy: { depth: 1, slip: 1 },
    sailor: { depth: 1, slip: 0.5 },
    boatswain: { depth: 2, slip: 0.4 },
  },
  sungka: {
    boy: { depth: 1, slip: 1 },
    sailor: { depth: 1, slip: 0.5 },
    boatswain: { depth: 2, slip: 0.25 },
  },
  mpale: {
    boy: { depth: 1, slip: 1 },
    sailor: { depth: 1, slip: 0.5 },
    boatswain: { depth: 2, slip: 0.25 },
  },
} as const satisfies Record<SowingId, Record<RivalSkill, Sower>>

// --- Pachisi: a race round a cross, by cowrie shells.

export const PACHISI_MEN = 4

/** Men brought home that win the match. */
export const PACHISI_GOAL = 2

export const COWRIES = 6

/** What a throw is worth by the number of shells that fell mouth up. */
export const COWRIE_WORTH = [25, 10, 2, 3, 4, 5, 6] as const

/** Throws that give another one. */
export const GRACE = [6, 10, 25] as const

export const RIVAL_RUNNERS = {
  boy: { slip: 1 },
  sailor: { slip: 0.45 },
  boatswain: { slip: 0 },
} as const satisfies Record<RivalSkill, { slip: number }>
