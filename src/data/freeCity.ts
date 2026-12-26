import type { Need } from './island.ts'
import type { StateId } from './states.ts'

/** The free city: the last age of the town on the island, and its council's letters to the crowns. */

/** Captain's level from which the port can become a free city. */
export const FREE_CITY_LEVEL = 40

/** People the city has room for, and needs before its bell can call the crowns. */
export const FREE_CITY_PEOPLE = 4000

/** Terraces, granaries and a fishing fleet: this share of the city's bread must still come by sea. */
export const FREE_CITY_GRAIN_SHARE = 0.05

/** Grain the city's storehouses keep: ninety days for a full city. */
export const FREE_CITY_GRAIN_ROOM = 450

/** Whole quarters set out for the island now. */
export const FREE_CITY_SETTLERS_SIZE = { min: 120, max: 220 } as const

/** Experience for turning the port into a free city. */
export const FREE_CITY_FOUNDING_XP = 2000

/** More people find the way to a free city than to a small town, so many times over. */
export const FREE_CITY_NEWCOMERS_FACTOR = 6

/** With a coin of its own to change theirs into, the city asks more of a foreign merchant for the berth. */
export const MINT_MOORING_FEE = 100

/** A flag over the harbour and a coin in every purse: what each of them gives away of the secret. */
export const FLAG_LOSS = 10
export const COIN_LOSS = 10

/** The crowns the council writes to: every country with a port open to trade, save the king of Spain's lands. */
export const CROWN_IDS = [
  'england',
  'dutchRepublic',
  'france',
  'denmark',
  'empire',
  'poland',
  'genoa',
  'venice',
  'ottoman',
  'mughal',
  'banten',
  'japan',
] as const satisfies readonly StateId[]

export type CrownId = (typeof CROWN_IDS)[number]

/** How well a country must think of the captain to put its seal under the city's letter. */
export const SEAL_STANDING = 60

/** Seals that keep the king's guns silent. */
export const SEALS_NEEDED = 3

/** Experience for every seal. */
export const SEAL_XP = 1000

/** The gift that goes with the letter: something each country's own ports are short of, all of like worth. */
export const SEAL_GIFTS: Record<CrownId, Need> = {
  england: { goodId: 'indigo', units: 65 },
  dutchRepublic: { goodId: 'tobacco', units: 90 },
  france: { goodId: 'spices', units: 60 },
  denmark: { goodId: 'brandy', units: 80 },
  empire: { goodId: 'oliveOil', units: 160 },
  poland: { goodId: 'wine', units: 150 },
  genoa: { goodId: 'silver', units: 40 },
  venice: { goodId: 'furs', units: 50 },
  ottoman: { goodId: 'glass', units: 45 },
  mughal: { goodId: 'ivory', units: 45 },
  banten: { goodId: 'porcelain', units: 50 },
  japan: { goodId: 'silk', units: 33 },
}
