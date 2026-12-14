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
  /**
   * Where the good comes from. Markets further from home keep less of it and
   * pay more (see `FAR_STOCK`, `FAR_PRICE`). Every good so far is European.
   */
  home: RegionId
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
    home: 'europe',
  },
  wood: {
    id: 'wood',
    name: 'Дерево',
    kind: 'raw',
    basePrice: 14,
    referenceStock: 540,
    markets: EUROPE,
    home: 'europe',
  },
  wine: {
    id: 'wine',
    name: 'Вино',
    kind: 'raw',
    basePrice: 24,
    referenceStock: 420,
    markets: EUROPE,
    home: 'europe',
  },
  cloth: {
    id: 'cloth',
    name: 'Сукно',
    kind: 'raw',
    basePrice: 32,
    referenceStock: 360,
    markets: EUROPE,
    home: 'europe',
  },
  sugar: {
    id: 'sugar',
    name: 'Цукор',
    kind: 'raw',
    basePrice: 28,
    referenceStock: 360,
    markets: EUROPE,
    home: 'europe',
  },
  spices: {
    id: 'spices',
    name: 'Спеції',
    kind: 'raw',
    basePrice: 60,
    referenceStock: 240,
    markets: EUROPE,
    home: 'europe',
  },
  salt: {
    id: 'salt',
    name: 'Сіль',
    kind: 'raw',
    basePrice: 8,
    referenceStock: 700,
    markets: EUROPE,
    home: 'europe',
  },
  fish: {
    id: 'fish',
    name: 'Риба',
    kind: 'raw',
    basePrice: 16,
    referenceStock: 540,
    markets: EUROPE,
    home: 'europe',
  },
  furs: {
    id: 'furs',
    name: 'Хутро',
    kind: 'raw',
    basePrice: 70,
    referenceStock: 200,
    markets: EUROPE,
    home: 'europe',
  },
  brandy: {
    id: 'brandy',
    name: 'Бренді',
    kind: 'crafted',
    basePrice: 45,
    referenceStock: 240,
    markets: EUROPE,
    home: 'europe',
  },
  rum: {
    id: 'rum',
    name: 'Ром',
    kind: 'crafted',
    basePrice: 50,
    referenceStock: 240,
    markets: EUROPE,
    home: 'europe',
  },
} as const satisfies Record<GoodId, Good>
