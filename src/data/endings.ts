import type { StateId } from './states.ts'
import type { Request } from './village.ts'

/** What becomes of the city after the night of the bell: four ends of one story, and a game that goes on. */

export const ENDING_IDS = ['free', 'governor', 'pirate', 'ghost'] as const

export type EndingId = (typeof ENDING_IDS)[number]

/** The flags that can be raised on the tower at dawn; the king's was signed for the evening before. */
export const TOWER_ENDING_IDS = ['free', 'pirate', 'ghost'] as const

export type TowerEndingId = (typeof TOWER_ENDING_IDS)[number]

/** Days between the payments to the captain, and how much each city sends. */
export const PURSE_DAYS = 30
export const PURSE: Record<EndingId, number> = { free: 1500, governor: 3000, pirate: 0, ghost: 0 }

/** The king pays his new governor for the signature. */
export const GOVERNOR_GOLD = 50_000

/** People who will not live under the king. */
export const GOVERNOR_LEAVERS = 1200

/** Standing changed by an ending, country by country; `all` is for every country with a port. */
export const ENDING_STANDING: Record<
  EndingId,
  { all?: number; by?: Partial<Record<StateId, number>> }
> = {
  free: {},
  governor: { by: { spain: 200, england: -40, dutchRepublic: -40 } },
  pirate: { all: -40 },
  ghost: {},
}

/** Merchants of a free city: each stays half as long as in a port, and twice as many come. */
export const FREE_CITY_MERCHANT_STAY_DAYS = 6
export const FREE_CITY_MERCHANT_PAUSE_DAYS = 3

/** What the pirates' dealer pays of the usual price, and how much gold he has for a month. */
export const DEALER_PRICE_SHARE = 0.75
export const DEALER_GOLD = 10_000
export const DEALER_DAYS = 30

/** So near to an island that is no more, whoever follows the captain loses the way, in miles. */
export const GHOST_RANGE = 150

/** What a free city's council asks for, one thing a month, round and round. */
export const COUNCIL_REQUESTS: readonly Request[] = [
  { who: 'tome', goodId: 'wood', units: 120 },
  { who: 'beatris', goodId: 'glass', units: 25 },
  { who: 'yusuf', goodId: 'oliveOil', units: 60 },
  { who: 'ilse', goodId: 'cloth', units: 50 },
  { who: 'tome', goodId: 'wine', units: 80 },
  { who: 'beatris', goodId: 'brandy', units: 40 },
  { who: 'yusuf', goodId: 'salt', units: 150 },
  { who: 'ilse', goodId: 'soap', units: 40 },
]
