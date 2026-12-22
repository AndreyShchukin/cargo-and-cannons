import type { NpcKind } from './fleet.ts'

/**
 * The fight for the decks, turn by turn: the two lashed ships make one board
 * of squares, ours on the left (columns 0 to 4), theirs on the right (5 to 9),
 * the bow at row 0. Each side's whole crew comes on deck at once, in at most
 * ACTIVE_MOST bands (stacks) of men of one kind, after the old tactics games.
 */
export const DECK_COLS = 10
export const DECK_ROWS = 8
/** Columns of our deck; the rest are theirs. */
export const OUR_COLS = 5
/** Most bands of men one side has on the board. */
export const ACTIVE_MOST = 7

/** How seasoned a band is: men who have come through fights hit harder and last longer. */
export type Rank = 'novice' | 'seasoned' | 'veteran'
/** Ranks from green to old hands. */
export const RANK_ORDER: readonly Rank[] = ['novice', 'seasoned', 'veteran']
/** What each rank adds to a man's blows and to his health. */
export const RANKS: Record<Rank, { power: number; hp: number }> = {
  novice: { power: 1, hp: 1 },
  seasoned: { power: 1.1, hp: 1.05 },
  veteran: { power: 1.2, hp: 1.1 },
}
/** A band goes up a rank in a fight once it has cut down this many foes for each of its own men. */
export const PROMOTE_KILLS = 2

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
/**
 * What each man is aboard, and what it makes of him in a fight:
 * - sailor: a plain hand with cutlass and one pistol shot;
 * - boarder: picked men for going over the rail, quicker and harder hitting;
 * - musketeer: long gun, reloads every few rounds, poor with steel;
 * - gunner: big men from the guns, slow, whose blow throws a man back a square.
 * hp and strength multiply a sailor's; move adds to his squares.
 */
export const ROLES = {
  sailor: { hp: 1, strength: 1, move: 0 },
  boarder: { hp: 1, strength: 1.15, move: 1 },
  musketeer: { hp: 0.9, strength: 0.8, move: 0 },
  gunner: { hp: 1.3, strength: 1.1, move: -1 },
} as const
export type Role = keyof typeof ROLES

/** The musketeer's long gun: further and surer than a pistol, loaded again after `reload` rounds. */
export const MUSKET = { range: 8, hit: 0.9, fallOff: 0.06, damage: 7, spread: 1, reload: 2 } as const

/** How each kind of crew is made up, as shares of its men. */
export const ROLE_MIX = {
  pirate: { sailor: 0.4, boarder: 0.4, musketeer: 0.1, gunner: 0.1 },
  navy: { sailor: 0.35, boarder: 0.15, musketeer: 0.35, gunner: 0.15 },
  trader: { sailor: 0.75, boarder: 0.05, musketeer: 0.1, gunner: 0.1 },
} as const satisfies Record<NpcKind, Record<Role, number>>

/**
 * Our own crew: musketeers a fixed share, `gunnersPerGun` gunners for
 * each gun (to `gunnersMost`), boarders a base share and more
 * for every tenth of boarding edge the captain's skill gives (to `boardersMost`).
 */
export const OUR_MIX = { musketeer: 0.15, gunnersPerGun: 0.5, gunnersMost: 0.25, boarder: 0.1, perEdge: 0.15, boardersMost: 0.45 } as const

/** A band's volley: each man's ball does the gun's damage times the chance, give or take this share. */
export const VOLLEY_SPREAD = 0.15
/** A band that loses at least this share of its men in one blow is shaken by it. */
export const HEAVY_LOSS = 0.34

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
/**
 * Heart in a fight. When a man falls, his mates within `near` squares are
 * shaken (their blows `shaken` as hard) and the foes about him take heart
 * (`bold`), till the end of the next round. A critical hit heartens the
 * striker's mates; the captain's hit shakes the victim's. A foe both shaken
 * and hurt below `flee` of his health runs for his own stern: he can be
 * taken prisoner, and if he gets there he slips below and fights no more.
 */
export const MORALE = { near: 2, shaken: 0.8, bold: 1.15, flee: 0.4 } as const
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
export const CAPTAIN_SHOT = { every: 3, hit: 0.8, damage: 12 } as const

/**
 * What the captain's own skills bring to the fight on the decks, for our side
 * only: a better chance of critical blows and of hitting with a shot, his
 * pistols loaded again sooner, men who keep their heart when mates fall, and a
 * name that makes the foe run sooner.
 */
export type DeckPerks = {
  /** Added to the chance of a critical hit. */
  crit: number
  /** Added to every shot's chance of hitting. */
  aim: number
  /** Rounds between the captain's shots. */
  captainEvery: number
  /** Taken off what a mate's fall does to a man's blows. */
  steady: number
  /** Share of his health below which a shaken foe runs. */
  flee: number
}

export const NO_DECK_PERKS: DeckPerks = { crit: 0, aim: 0, captainEvery: CAPTAIN_SHOT.every, steady: 0, flee: MORALE.flee }
