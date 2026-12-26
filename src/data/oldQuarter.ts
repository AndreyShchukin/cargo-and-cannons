import type { Need } from './island.ts'

/** The first town, on the slope over the harbour: five old houses to clear and look through by lantern. */

/** The houses, in the order of their pages in the founder's journal. */
export const QUARTER_PLACE_IDS = ['belfry', 'bakery', 'pilot', 'dock', 'founder'] as const

export type QuarterPlaceId = (typeof QUARTER_PLACE_IDS)[number]

/** All six pages: five lie in the houses, the last one came from don Enrique's archive. */
export const JOURNAL_PAGE_IDS = [...QUARTER_PLACE_IDS, 'deal'] as const

export type JournalPageId = (typeof JOURNAL_PAGE_IDS)[number]

/** What it takes to clear one house of its stones, and how long; wood may lie ready by all, but one is worked on at a time. */
export const CLEARING_NEED = { goodId: 'wood', units: 40 } as const satisfies Need
export const CLEARING_DAYS = 10

/** Experience for each page once it is read at school. */
export const PAGE_XP = 1000

/** The belfry's rope: the watch rings in time, and a raid is known of this long before it comes. */
export const BELL_WARNING_DAYS = 30

/** The old ovens: this share less grain goes into the same bread. */
export const OVEN_SAVING = 0.2

/** The draughts from the old dock: the island's yard mends at this share of the usual price. */
export const DRAUGHT_REPAIR_SHARE = 0.4

/** What lies in the founder's casket. */
export const CASKET_GOLD = 5000
