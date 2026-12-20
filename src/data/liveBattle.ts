/**
 * Numbers for the battle fought at the helm: the ships sail on a patch of
 * open sea in real time, the wind decides how fast each can go, and the guns
 * fire off one beam or the other.
 *
 * Distances are in yards on the battle sea, times in seconds.
 */

/** Battle speed (yards a second) for each mile a day the ship makes on the map. */
export const SPEED_SCALE = 0.42

/**
 * How much of her best speed a ship makes by the angle between her bow and
 * the wind she sails against (0° straight into it, 180° running before it).
 * Close-hauled square-riggers barely move; a wind on the beam or quarter is best.
 */
export const POINTS_OF_SAIL: readonly (readonly [number, number])[] = [
  [0, 0.08],
  [35, 0.12],
  [55, 0.55],
  [90, 0.95],
  [120, 1],
  [150, 0.9],
  [180, 0.78],
]

/** Seconds for the speed to settle at what the sails give. */
export const SPEED_LAG = 2.5

/** Degrees a second the helm turns her at full speed; slower when she barely moves. */
export const TURN_RATE = 26
/** Share of the turning she keeps with no way on. */
export const TURN_AT_REST = 0.35

/** Sail settings: furled, half sail, full sail. */
export const SAIL_LEVELS = [0, 0.5, 1] as const

/** How far a ball carries, and how fast. */
export const GUN_RANGE = 300
export const BALL_SPEED = 360

/** Half the width of the arc each broadside covers, in degrees either side of the beam. */
export const BROADSIDE_ARC = 32

/** Degrees each ball may stray from where it was pointed, and its range spread. */
export const BALL_SPREAD = 7
export const RANGE_SPREAD = 0.12

/** Seconds a broadside takes to reload with a full gun crew. */
export const RELOAD_SECONDS = 6
/** Sailors needed at each gun for the fastest reload; fewer men load slower, down to a floor. */
export const MEN_PER_GUN = 3
export const RELOAD_SLOWEST = 2.5

/** Seconds between the guns of one broadside going off, along the side. */
export const RIPPLE_SECONDS = 0.07

/** Hull points one ball that strikes knocks off, as a share of the round-based volley per cannon. */
export const BALL_HULL_SHARE = 0.7

/** Sailors are killed at one for this many hull points struck off. */
export const HULL_PER_SAILOR = 10

/** Length and beam of a ship of the middle size, in yards; bigger hulls scale up. */
export const SHIP_LENGTH = 58
export const SHIP_BEAM = 17

/** Where the ships start: this far apart, the foe off the bow. */
export const START_DISTANCE = 520

/** Past this distance the ships have parted and the battle is over. */
export const PARTING_DISTANCE = 850

/** Out of gunshot (this far apart) for this long, the ships have drawn off from each other. */
export const APART_DISTANCE = 480
export const APART_SECONDS = 20

/** A battle that drags on this long ends with both sides drawing off. */
export const BATTLE_SECONDS = 300

/** Share of hull or crew below which a pirate or merchant gives up and runs; warships fight on. */
export const BREAK_SHARE = 0.3

/** The foe opens fire once you sit this deep inside the reach of the shot she has loaded. */
export const FOE_FIRE_RANGE = 0.85

/** The three kinds of shot: round for the hull, chain for the rigging, grape for the men. */
export const SHOT_KINDS = ['round', 'chain', 'grape'] as const
export type ShotKind = (typeof SHOT_KINDS)[number]

/** How far each kind of shot carries, as a share of GUN_RANGE: light chain and scattering grape fall short. */
export const SHOT_REACH = { round: 1, chain: 0.75, grape: 0.5 } as const satisfies Record<
  ShotKind,
  number
>

/** Grape scatters wider than ball, degrees either side. */
export const GRAPE_SPREAD = 14

/** What one chain-shot ball tears from the rigging (1 is whole), and its share of a round ball's hull damage. */
export const CHAIN_RIGGING_PER_BALL = 0.04
export const CHAIN_HULL = 0.25

/** Sailors one charge of grape kills when it sweeps the deck. */
export const GRAPE_KILLS = 0.6

/**
 * How each kind of captain fights: the range she likes to lie at (share of
 * gun range), and whether she runs from the start.
 */
export const FOE_TACTICS = {
  /** Pirates close in hard: grape at close quarters, chain to stop a runner. */
  pirate: { standoff: 0.35, runs: false },
  /** Merchants only want to get away, firing when the chaser crosses their beam. */
  trader: { standoff: 0.8, runs: true },
  /** Warships lie off at long range and pound the hull. */
  navy: { standoff: 0.65, runs: false },
} as const satisfies Record<'pirate' | 'trader' | 'navy', { standoff: number; runs: boolean }>

/** Degrees off the wind no captain tries to steer: she would lose all way. */
export const NO_GO = 48

/** Ships this close (centre to centre, yards) can throw grapnels and board. */
export const BOARD_RANGE = 80

/**
 * The fight for the deck, once the ships are lashed together: every beat the
 * captains' orders clash, the front moves towards one ship's stern, and both
 * crews bleed. The front runs from -1 (our deck carried) to 1 (theirs).
 */
export const DECK_BEAT = 3.5

/** How far the front moves in a beat for a crew twice as strong (by men squared, as at the guns). */
export const DECK_PUSH_EDGE = 0.16

/** How far the front moves for the order that beats the other's (press beats volley, volley beats hold, hold beats press). */
export const DECK_PUSH_ORDER = 0.24

/** Share of the other side's fighting men each side cuts down in an even beat. */
export const DECK_KILL = 0.06

/** Losses for the side whose order was beaten, and for the side that beat it. */
export const DECK_LOSS_BEATEN = 1.8
export const DECK_LOSS_WINNER = 0.6

/** A musket volley that is not rushed cuts down this many times more men. */
export const VOLLEY_KILLS = 1.5

/** Beats the muskets take to load again after a volley. */
export const MUSKET_RELOAD_BEATS = 2

/** Where the front stands as the boarders come over the rail: a step onto the other deck, a long one if they caught the crew at the guns. */
export const BOARDERS_LAND = 0.15
export const SURPRISE_LAND = 0.15

/** The captain's pistol on deck: seconds to load it again, and the chance a shot drops the man aimed at. */
export const PISTOL_SECONDS = 4
export const PISTOL_HIT = 0.7

/** Once lashed, the crews haul the ships together side by side: this share of the way each second. */
export const HAUL_RATE = 1.2

/** The defenders can cut the grapnels only once the boarders are thrown back this far onto their own deck. */
export const CUT_FREE_AT = 0.25

/** How a foe captain likes to fight on deck: her chances of each order. */
export const DECK_HABITS = {
  pirate: { press: 0.5, hold: 0.2, volley: 0.3 },
  trader: { press: 0.2, hold: 0.55, volley: 0.25 },
  navy: { press: 0.25, hold: 0.35, volley: 0.4 },
} as const satisfies Record<'pirate' | 'trader' | 'navy', Record<'press' | 'hold' | 'volley', number>>

/** After a boarding is beaten off, neither side tries again for this long. */
export const BOARD_COOLDOWN = 12

/** How much stronger (by men squared) a foe must be before she tries to board: pirates are bold, merchants timid. */
export const FOE_BOARDS_AT = { pirate: 1.3, trader: 2.5, navy: 1.5 } as const satisfies Record<
  'pirate' | 'trader' | 'navy',
  number
>

/**
 * A foe softens us up with her guns first: she tries to board only once our
 * hull is below this share, or our rigging torn below RIGGING_SOFT.
 */
export const HULL_SOFT = { pirate: 0.75, trader: 0.4, navy: 0.5 } as const satisfies Record<
  'pirate' | 'trader' | 'navy',
  number
>
export const RIGGING_SOFT = 0.4

/** Seconds a patch-up takes; the guns stand idle meanwhile. */
export const REPAIR_SECONDS = 8

/** Yards between a foe and each escort sailing abeam of her when the fight begins. */
export const ESCORT_SPACING = 170
