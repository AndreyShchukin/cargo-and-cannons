export const GOOD_IDS = [
  'grain',
  'wood',
  'wine',
  'cloth',
  'sugar',
  'spices',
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
  grain: { id: 'grain', name: 'Зерно', kind: 'raw', basePrice: 10, referenceStock: 200 },
  wood: { id: 'wood', name: 'Дерево', kind: 'raw', basePrice: 14, referenceStock: 180 },
  wine: { id: 'wine', name: 'Вино', kind: 'raw', basePrice: 24, referenceStock: 140 },
  cloth: { id: 'cloth', name: 'Сукно', kind: 'raw', basePrice: 32, referenceStock: 120 },
  sugar: { id: 'sugar', name: 'Цукор', kind: 'raw', basePrice: 28, referenceStock: 120 },
  spices: { id: 'spices', name: 'Спеції', kind: 'raw', basePrice: 60, referenceStock: 80 },
  brandy: { id: 'brandy', name: 'Бренді', kind: 'crafted', basePrice: 45, referenceStock: 80 },
  rum: { id: 'rum', name: 'Ром', kind: 'crafted', basePrice: 50, referenceStock: 80 },
} as const satisfies Record<GoodId, Good>
