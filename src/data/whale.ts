/** The island that is a whale: how rarely it is met, what lies on its back and when it wakes. */

/** Chance to sight it on a day in the open ocean once the seas have been quiet, and how it grows with each day more. */
export const WHALE_CHANCE = 0.015
export const WHALE_CHANCE_STEP = 0.0001

/** The whale's back out of the water: half its length and half its width, in yards, and how high it stands. */
export const WHALE_BACK = { x: 60, y: 21, height: 8 } as const

/** Where the boat lies against its side, and how close to it is close enough. */
export const BOAT = { x: 4, y: 20, reach: 5 } as const
export const BLOWHOLE = { x: 34, y: -2, reach: 7 } as const

/** Seconds of daylight, and how long before dusk the crew is warned. */
export const DAYLIGHT = 100
export const DUSK_WARNING = 20

/** Lumps of ambergris: how many of each, and how many armfuls in one. */
export const LUMPS = {
  small: { count: 16, armfuls: 1 },
  great: { count: 8, armfuls: 3 },
} as const

export type LumpKind = keyof typeof LUMPS

/** All the armfuls on its back. */
export const ALL_ARMFULS =
  LUMPS.small.count * LUMPS.small.armfuls + LUMPS.great.count * LUMPS.great.armfuls

/** The captain ashore: yards a second, slower with each armful, how many can be carried, and seconds to pick up a small lump. */
export const WALKER = { speed: 10, slowed: 0.13, carries: 3, pick: 0.5, reach: 2.8 } as const

/** Hewing a great lump: strokes it takes and seconds for each. */
export const HEWING = { strokes: 4, seconds: 0.55 } as const

/** Sailors who gather small lumps by themselves, and their pace. */
export const MATES = { count: 3, speed: 5, pick: 1.4 } as const

/** How the whale is stirred, of 100: by a second of walking, of each mate at work, by a stroke of the axe; and how it settles in a second of stillness. */
export const STIR = { walk: 1, mate: 0.25, stroke: 4, settle: 5, full: 100 } as const

/** It listens: seconds between, of warning, of listening, and how a second of noise stirs it then. */
export const LISTENING = {
  every: { min: 11, max: 17 },
  warning: 1.5,
  seconds: 2.6,
  noise: 15,
} as const

/** Its breath: seconds between spouts and of steam before one, and how it stirs when it douses someone. */
export const SPOUT = { every: { min: 15, max: 23 }, warning: 1.6, seconds: 1.4, stir: 5 } as const

/** Seconds from its waking until the water closes over its back. */
export const SINKING = 7

/** Share of the ambergris lost when it dives with the captain still on its back, and sailors lost. */
export const DIVED_LOSS = 0.5
export const DIVED_DEAD = { min: 0, max: 2 } as const

/** Ducats a port of ordinary taste pays for a pound of ambergris, and how far tastes differ. */
export const AMBERGRIS_PRICE = 60
export const AMBERGRIS_TASTE = { min: 0.7, max: 1.4 } as const

/** Experience for ambergris brought away: most for the whole of it. */
export const WHALE_XP = 300
