import type { Request } from './village.ts'

/** The small town: the third age of the town on the island. */

/** Captain's level from which the village can become a small town. */
export const TOWN_LEVEL = 20

/** People the small town has room for, and needs to become a port. */
export const TOWN_PEOPLE = 500

/** The fields grow with the town: this share of its bread must still come by sea. */
export const TOWN_GRAIN_SHARE = 0.16

/** Grain the town's stone storehouse keeps: ninety days for a full town. */
export const TOWN_GRAIN_ROOM = 180

/** Word has gone round: whole streets come now, not single families. */
export const TOWN_SETTLERS_SIZE = { min: 20, max: 45 } as const

/** Experience for turning the village into a small town. */
export const TOWN_FOUNDING_XP = 600

/** The town's own shipyard mends for gold, at this share of the usual price. */
export const TOWN_REPAIR_SHARE = 0.5

/** What the small town asks for once the village has all it asked. */
export const TOWN_REQUESTS: readonly Request[] = [
  { who: 'tome', goodId: 'wine', units: 40 },
  { who: 'yusuf', goodId: 'glass', units: 12 },
  { who: 'beatris', goodId: 'brandy', units: 15 },
  { who: 'ilse', goodId: 'sugar', units: 25 },
  { who: 'ilse', goodId: 'soap', units: 20 },
]
