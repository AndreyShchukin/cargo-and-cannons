/** The port: the fourth age of the town on the island. Not to be confused with the ports of the world. */

/** Captain's level from which the small town can become a port. */
export const FREE_PORT_LEVEL = 30

/** People the port has room for, and needs to become a free town. */
export const FREE_PORT_PEOPLE = 1500

/** Terraces up the slopes: this share of the port's bread must still come by sea. */
export const FREE_PORT_GRAIN_SHARE = 0.1

/** Grain the port's storehouses keep: ninety days for a full port. */
export const FREE_PORT_GRAIN_ROOM = 340

/** Whole villages set out for the island now. */
export const FREE_PORT_SETTLERS_SIZE = { min: 60, max: 120 } as const

/** Experience for turning the small town into a port. */
export const FREE_PORT_FOUNDING_XP = 1000

/** More people find the way to a port than to a small town, so many times over. */
export const FREE_PORT_NEWCOMERS_FACTOR = 3

/** Foreign merchants come to a port sooner one after another, stay longer, and pay for the berth. */
export const FREE_PORT_MERCHANT_PAUSE_SHARE = 2 / 3
export const FREE_PORT_MERCHANT_STAY_DAYS = 12
export const MOORING_FEE = 60

/** One more merchant tells little new of a port that so many call at: less than of a small town. */
export const FREE_PORT_MERCHANT_LOSS = 1

/** What the island's own bank pays a year: less than any abroad, but it never stops paying out. */
export const HOME_BANK_RATE = 0.03

/** Behind the fort's walls a raid finds only this share of goods and grain. */
export const FORT_RAID_SHARE = 1 / 4
