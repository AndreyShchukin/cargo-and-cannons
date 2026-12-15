/**
 * Ships taken in battle. A prize can be towed into port and sold to the
 * prize court there, or stripped of planks and spars to patch one's own
 * hull. A ship towing another crawls: a captain has to choose between the
 * prize and his speed.
 */

/** The most prizes one ship can tow at a time. */
export const TOW_LIMIT = 2;

/** Share of her own speed a ship keeps towing none, one or two prizes. */
export const TOW_SPEED = [1, 0.55, 0.35] as const;

/** Share of a prize's price (for her hull as it is) the prize court pays. */
export const PRIZE_SALE_SHARE = 0.35;

/** Hull points the carpenters take from each point of a prize's hull to patch their own. */
export const PRIZE_REPAIR_SHARE = 0.5;

/**
 * Prize money for an escort, by her guns: a fair purse fished up if she
 * sank, her whole pay chest if she was taken.
 */
export const ESCORT_GOLD_PER_GUN = { sunk: 40, captured: 120 } as const;

/** The squadron's war chest, taken when no ship of it is left afloat. */
export const SQUADRON_CHEST = { min: 2500, max: 4000 } as const;
