import type { NpcKind } from './fleet.ts'

/**
 * The fight for the decks, turn by turn: the two lashed ships make one board
 * of squares, ours on the left (columns 0 to 4), theirs on the right (5 to 9),
 * the bow at row 0. Each side has at most ACTIVE_MOST men on the board; the
 * rest of the crew waits below and comes up as men fall.
 */
export const DECK_COLS = 10
export const DECK_ROWS = 8
/** Columns of our deck; the rest are theirs. */
export const OUR_COLS = 5
/** Most men of one side on the board at once. */
export const ACTIVE_MOST = 12

/** Masts stand in the same squares on every deck: two to a ship. */
export const MASTS: readonly { col: number; row: number }[] = [
  { col: 2, row: 2 },
  { col: 2, row: 5 },
  { col: 7, row: 2 },
  { col: 7, row: 5 },
]
/** Cargo left on deck: a few pieces scattered on each ship. */
export const CARGO_PER_DECK = { least: 3, most: 5 } as const

/** A sailor as he comes: health, the weight of his blows, how far and how soon he moves. */
export const SAILOR = { hp: 10, strength: 3, agility: 3 } as const
/** Each man differs a little: up to this much either way. */
export const SAILOR_SPREAD = { hp: 2, strength: 0.6 } as const
/** Squares a man may move in a turn, by his agility: the quick go further. */
export const MOVE_SQUARES = { least: 2, most: 4 } as const

/** How each kind of foe's men compare with plain sailors. */
export const CREW_MAKE = {
  pirate: { hp: 1, strength: 1.15 },
  navy: { hp: 1.1, strength: 1.05 },
  trader: { hp: 0.85, strength: 0.8 },
} as const satisfies Record<NpcKind, { hp: number; strength: number }>

/** Each man's one pistol shot: how far it carries, how sure it is close up, what it does. */
export const PISTOL = { range: 6, hit: 0.85, fallOff: 0.08, damage: 6, spread: 1 } as const
/** A barrel or sacks between shooter and target spoil the aim by this much. */
export const COVER = 0.3
/** A cutlass cut does the striker's strength, give or take this share. */
export const BLOW_SPREAD = 0.3
/**
 * Now and then a blow or a ball finds the gap: a critical hit does this many
 * times the damage. Rolled for every cut, shot and the captain's pistol, so no
 * exchange is ever quite sure.
 */
export const CRITICAL = { chance: 0.12, factor: 2 } as const
/** A man struck hits back once a round, this hard. */
export const RETALIATION = 0.5
/** Standing on guard halves what a blow does. */
export const GUARD = 0.5

/**
 * A crew strikes its colours once it has lost at least this share of its men
 * and has fewer than this share of the other side's men left.
 */
export const SURRENDER = { lost: 0.5, outnumbered: 0.25 } as const

/**
 * The captain's own pistols, fired from the quarterdeck over the heads of
 * his men: once every few rounds, at any foe on the board, sure and heavy.
 * The shot is his, not a man's turn: the man whose turn it is still acts.
 */
export const CAPTAIN_SHOT = { every: 3, hit: 0.8, damage: 8 } as const
