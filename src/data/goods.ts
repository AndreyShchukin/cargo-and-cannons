import type { RegionId } from './regions.ts'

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
  /**
   * Regions whose markets deal in this good every day. A port elsewhere still
   * takes it if it makes or needs it, or if a captain brings it in.
   */
  markets: readonly RegionId[]
}

/** The goods every European and Mediterranean market has dealt in from the start. */
const EUROPE = ['europe'] as const

export const GOODS = {
  grain: {
    id: 'grain',
    name: 'Зерно',
    kind: 'raw',
    basePrice: 10,
    referenceStock: 600,
    markets: EUROPE,
  },
  wood: {
    id: 'wood',
    name: 'Дерево',
    kind: 'raw',
    basePrice: 14,
    referenceStock: 540,
    markets: EUROPE,
  },
  wine: {
    id: 'wine',
    name: 'Вино',
    kind: 'raw',
    basePrice: 24,
    referenceStock: 420,
    markets: EUROPE,
  },
  cloth: {
    id: 'cloth',
    name: 'Сукно',
    kind: 'raw',
    basePrice: 32,
    referenceStock: 360,
    markets: EUROPE,
  },
  sugar: {
    id: 'sugar',
    name: 'Цукор',
    kind: 'raw',
    basePrice: 28,
    referenceStock: 360,
    markets: EUROPE,
  },
  spices: {
    id: 'spices',
    name: 'Спеції',
    kind: 'raw',
    basePrice: 60,
    referenceStock: 240,
    markets: EUROPE,
  },
  salt: {
    id: 'salt',
    name: 'Сіль',
    kind: 'raw',
    basePrice: 8,
    referenceStock: 700,
    markets: EUROPE,
  },
  fish: {
    id: 'fish',
    name: 'Риба',
    kind: 'raw',
    basePrice: 16,
    referenceStock: 540,
    markets: EUROPE,
  },
  furs: {
    id: 'furs',
    name: 'Хутро',
    kind: 'raw',
    basePrice: 70,
    referenceStock: 200,
    markets: EUROPE,
  },
  brandy: {
    id: 'brandy',
    name: 'Бренді',
    kind: 'crafted',
    basePrice: 45,
    referenceStock: 240,
    markets: EUROPE,
  },
  rum: {
    id: 'rum',
    name: 'Ром',
    kind: 'crafted',
    basePrice: 50,
    referenceStock: 240,
    markets: EUROPE,
  },
} as const satisfies Record<GoodId, Good>
