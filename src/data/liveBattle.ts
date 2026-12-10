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

/** The foe opens fire once you sit this deep inside her range. */
export const FOE_FIRE_RANGE = 0.85
/** The foe tries to lie at this share of gun range, beam on. */
export const FOE_STANDOFF = 0.6

/** Degrees off the wind no captain tries to steer: she would lose all way. */
export const NO_GO = 48
