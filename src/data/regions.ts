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
