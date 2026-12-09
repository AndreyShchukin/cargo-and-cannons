export const GOOD_IDS = [
  'grain',
  'wood',
  'wine',
  'cloth',
  'sugar',
  'spices',
  'salt',
  'fish',
  'furs',
  'brandy',
  'rum',
] as const

export type GoodId = (typeof GOOD_IDS)[number]

export type GoodKind = 'raw' | 'crafted'

export type Good = {
  id: GoodId
  name: string
  kind: GoodKind
  /** Price when a port holds exactly the reference stock. */
  basePrice: number
  /**
   * "Normal" stock for this good (S_target in the price formula).
   * Ports that keep more than this sell cheap; ports that keep less pay more.
   */
  referenceStock: number
}

export const GOODS = {
  grain: { id: 'grain', name: 'Зерно', kind: 'raw', basePrice: 10, referenceStock: 600 },
  wood: { id: 'wood', name: 'Дерево', kind: 'raw', basePrice: 14, referenceStock: 540 },
  wine: { id: 'wine', name: 'Вино', kind: 'raw', basePrice: 24, referenceStock: 420 },
  cloth: { id: 'cloth', name: 'Сукно', kind: 'raw', basePrice: 32, referenceStock: 360 },
  sugar: { id: 'sugar', name: 'Цукор', kind: 'raw', basePrice: 28, referenceStock: 360 },
  spices: { id: 'spices', name: 'Спеції', kind: 'raw', basePrice: 60, referenceStock: 240 },
  salt: { id: 'salt', name: 'Сіль', kind: 'raw', basePrice: 8, referenceStock: 700 },
  fish: { id: 'fish', name: 'Риба', kind: 'raw', basePrice: 16, referenceStock: 540 },
  furs: { id: 'furs', name: 'Хутро', kind: 'raw', basePrice: 70, referenceStock: 200 },
  brandy: { id: 'brandy', name: 'Бренді', kind: 'crafted', basePrice: 45, referenceStock: 240 },
  rum: { id: 'rum', name: 'Ром', kind: 'crafted', basePrice: 50, referenceStock: 240 },
} as const satisfies Record<GoodId, Good>
