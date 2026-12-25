/**
 * The numbers of the fight with the Kraken. Distances are the battle sea's
 * yards, times are seconds, shares are of the ship's whole hull or crew.
 */

/** Arms the beast has to lose; a lost one never grows back. */
export const ARMS = 8
/** Arms about the ship at once: at first, and one more for every so many cut off. */
export const ARMS_AT_ONCE = 3
export const LOST_PER_EXTRA_ARM = 4

/** How long an arm is from the water to its tip. */
export const ARM_LENGTH = 100
/** Half the width a ball has to pass within to strike an arm. */
export const ARM_WIDTH = 9
/** Balls of the plain kind an arm takes: so many, and so many more for each gun of the broadside. */
export const ARM_BALLS = { base: 1.1, perGun: 0.5 } as const
/** The head's, for each gun of the broadside, on top of its own. */
export const HEAD_BALLS = { base: 3, perGun: 4.8 } as const
export const HEAD_WIDTH = 24

/** What each shot does to it: chain cuts through arms, round ball breaks the head. */
export const SHOT_ON_ARM = { round: 1, chain: 1.45 } as const
export const SHOT_ON_HEAD = { round: 1, chain: 0.3 } as const

/** The sea about the beast is heavy with its arms: the ship makes this share of her speed. */
export const THICK_WATER = 0.6

/** Seconds of each thing an arm does. */
export const ARM_SECONDS = {
  /** Under water between one place and the next. */
  below: { min: 1.5, max: 4 },
  rising: 1.4,
  up: { min: 3, max: 5.5 },
  /** Bent back over the strip of water it will strike: the time there is to get clear. */
  rearing: 1.5,
  slam: 0.3,
  /** Lying spent on the water after the blow: the best mark for the guns. */
  down: 1.9,
  /** Bending in to seize the ship. */
  reaching: 1.2,
  diving: 1,
  severed: 2.4,
} as const

/** Where an arm comes up: this far from the ship. */
export const RISE_AT = { min: 52, max: 95 } as const
/** An arm further off than this goes under and comes up nearer. */
export const LEFT_BEHIND = 170

/** The blow of an arm across the ship. */
export const SLAM = { hull: 0.045, rigging: 0.05, men: 0.02, halfWidth: 8 } as const

/** Arms that lie this close to the ship may seize her, and hold if she is still this close. */
export const GRAB_REACH = 80
export const GRAB_CHANCE = 0.42
export const GRIPS_AT_ONCE = 2
/** Hull the grip crushes each second. */
export const CRUSH = 0.005
/** After so long the arm tears loose with a piece of the rigging. */
export const GRIP_SECONDS = 15
export const TORN_RIGGING = 0.18

/** The whole crew with axes cuts through a gripping arm in so many seconds. */
export const CHOP_SECONDS = 5.5
/** The tip draws back, then sweeps the deck; axemen caught standing go overboard. */
export const LASH = { every: 3.6, warning: 1.1, men: 0.07 } as const

/** The head comes up after each so many arms lost, and stays up so long. */
export const LOST_PER_HEAD = 2
export const HEAD_SECONDS = { rising: 1.8, up: 15, diving: 1.8, below: 4 } as const
export const HEAD_RISES_AT = 125
/** The water runs towards the open beak: yards a second, inside this distance. */
export const MAELSTROM = { pull: 7, reach: 230 } as const
export const BITE = { reach: 46, hull: 0.07, men: 0.04, every: 2.2 } as const

/** Hull or crew below these shares, the beast has what it wanted and lets the ship go. */
export const BEATEN_HULL = 0.12
export const BEATEN_CREW = 0.25

/** Past this from the middle of its water the ship is clear; the beast follows at this speed. */
export const LAIR = { radius: 420, follows: 8, warns: 0.6 } as const
/** A fight that drags on so long ends with the beast going down. */
export const KRAKEN_SECONDS = 420

/** Meeting it at sea: only captains of this level and above, and only with guns aboard. */
export const KRAKEN_LEVEL = 10

/** Chance on a day in its waters, once the seas have been quiet long enough, and how it grows with each day more. */
export const KRAKEN_CHANCE = 0.02
export const KRAKEN_CHANCE_STEP = 0.0002

/** Besides the open ocean it haunts the Norwegian Sea, this many miles off any shore. */
export const NORWEGIAN_SEA = { south: 62, north: 73, west: -8, east: 14, offShore: 60 } as const

/** The beast waits where the ship would be tomorrow; ending the day further off than this, she never meets it. */
export const LAIR_MILES = 55

/** Days under way before the next wonder may come, once the captain has turned away from the dark water. */
export const AVOIDED_QUIET_DAYS = 30

/** Fewer guns than this and the fight is hard, or all but lost: the mate says so beforehand. */
export const GUNS_ADVISED = 10
export const GUNS_HOPELESS = 6

/** Beating it brings this many times a treasure chest's worth, and experience. */
export const KRAKEN_WORTH = 1.5
export const KRAKEN_XP = 900

/** Of the sailors washed over the side, this share is pulled out of the water afterwards. */
export const PULLED_OUT = 0.5

/** Beaten, the ship gives up this share of every good, and sails so slowly under a broken mast until the next port. */
export const KRAKEN_CARGO_SHARE = 0.3
export const BROKEN_MAST_SPEED = 0.6
