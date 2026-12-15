/**
 * The great trading regions of c.1600. Each port belongs to one; each good is
 * traded in the markets of some of them. The world opens region by region.
 */
export const REGION_IDS = ['europe', 'atlantic', 'newWorld', 'indian', 'farEast'] as const

export type RegionId = (typeof REGION_IDS)[number]

export type Region = { id: RegionId; name: string }

export const REGIONS = {
  europe: { id: 'europe', name: 'Європа і Середземномор’я' },
  atlantic: { id: 'atlantic', name: 'Атлантика й Африка' },
  newWorld: { id: 'newWorld', name: 'Новий Світ' },
  indian: { id: 'indian', name: 'Індійський океан' },
  farEast: { id: 'farEast', name: 'Далекий Схід' },
} as const satisfies Record<RegionId, Region>

/**
 * Sea passages between regions: 0 at home, 1 to a neighbour (Europe and the
 * Atlantic islands, the Atlantic and the Indies round the Cape), and so on.
 * Europe and the Indies count three: the voyage round the Cape is twice as
 * long as the one to the Caribbean, so it must pay twice as much a hold.
 */
const HOPS: Record<RegionId, Record<RegionId, number>> = {
  europe: { europe: 0, atlantic: 1, newWorld: 2, indian: 3, farEast: 4 },
  atlantic: { europe: 1, atlantic: 0, newWorld: 1, indian: 1, farEast: 2 },
  newWorld: { europe: 2, atlantic: 1, newWorld: 0, indian: 2, farEast: 3 },
  indian: { europe: 3, atlantic: 1, newWorld: 2, indian: 0, farEast: 1 },
  farEast: { europe: 4, atlantic: 2, newWorld: 3, indian: 1, farEast: 0 },
}

export const regionHops = (from: RegionId, to: RegionId): number => HOPS[from][to]

/**
 * How far a good is from its home region, in hops (index): further away the
 * market keeps less of it and pays more. A producer at home and a buyer one
 * hop away differ about 6 times in price, three hops away about 20 times;
 * within one region, about 3 times. Tuned with sim/circuits.sim.ts so a round
 * trip to the Atlantic, the New World or the Indies pays within ±20% a day of
 * the best European one.
 */
export const FAR_STOCK = [1, 0.7, 0.55, 0.4, 0.35] as const
export const FAR_PRICE = [1, 1.5, 1.9, 3.5, 4.2] as const

export const farStock = (hops: number): number => FAR_STOCK[Math.min(hops, FAR_STOCK.length - 1)] ?? 1
export const farPrice = (hops: number): number => FAR_PRICE[Math.min(hops, FAR_PRICE.length - 1)] ?? 1
