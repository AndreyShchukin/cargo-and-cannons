import { GOODS, type GoodId } from './goods.ts'

export const PORT_IDS = [
  'lisbon',
  'antwerp',
  'genoa',
  'gdansk',
  'madeira',
  'alexandria',
  'amsterdam',
  'london',
  'seville',
  'venice',
  'marseille',
  'lubeck',
  'bergen',
  'istanbul',
] as const

export type PortId = (typeof PORT_IDS)[number]

/** How a port relates to a good: it decides the stock the port drifts back to. */
export type GoodRole = 'produces' | 'consumes' | 'neutral'

export type Port = {
  id: PortId
  name: string
  produces: readonly GoodId[]
  consumes: readonly GoodId[]
}

export const PORTS = {
  lisbon: {
    id: 'lisbon',
    name: 'Лісабон',
    produces: ['wine'],
    consumes: ['spices', 'sugar', 'fish'],
  },
  antwerp: {
    id: 'antwerp',
    name: 'Антверпен',
    produces: ['cloth'],
    consumes: ['wine', 'sugar', 'furs'],
  },
  // The 1590s famines brought Baltic grain to Italy by the shipload, and
  // Genoese houses in Alexandria shipped pepper home past Venice.
  genoa: {
    id: 'genoa',
    name: 'Генуя',
    produces: ['cloth', 'wine'],
    consumes: ['wood', 'grain', 'spices'],
  },
  gdansk: {
    id: 'gdansk',
    name: 'Гданськ',
    produces: ['wood', 'grain'],
    consumes: ['wine', 'cloth'],
  },
  madeira: { id: 'madeira', name: 'Мадейра', produces: ['sugar'], consumes: ['grain', 'cloth'] },
  alexandria: {
    id: 'alexandria',
    name: 'Александрія',
    // Red Sea pepper and the sugar cane of the Nile delta; no timber, and the
    // pashas' households wore Muscovy sable brought round through Istanbul.
    produces: ['spices', 'sugar'],
    consumes: ['wood', 'cloth', 'furs'],
  },
  // Herring and Leiden cloth; the Baltic grain and Biscay salt come in.
  amsterdam: {
    id: 'amsterdam',
    name: 'Амстердам',
    produces: ['fish', 'cloth'],
    consumes: ['grain', 'salt', 'wood'],
  },
  london: {
    id: 'london',
    name: 'Лондон',
    produces: ['cloth'],
    consumes: ['wine', 'sugar', 'furs'],
  },
  // The Indies fleet's harbour, with the salt pans of Cádiz Bay nearby.
  seville: {
    id: 'seville',
    name: 'Севілья',
    produces: ['salt', 'wine'],
    consumes: ['cloth', 'wood', 'fish'],
  },
  venice: {
    id: 'venice',
    name: 'Венеція',
    produces: ['salt', 'cloth'],
    consumes: ['grain', 'furs', 'fish'],
  },
  marseille: {
    id: 'marseille',
    name: 'Марсель',
    produces: ['wine', 'salt'],
    consumes: ['spices', 'grain'],
  },
  // Lüneburg salt and Novgorod furs pass through the Hansa's capital.
  lubeck: {
    id: 'lubeck',
    name: 'Любек',
    produces: ['salt', 'furs'],
    consumes: ['wine', 'cloth', 'spices'],
  },
  // Stockfish from the Lofoten, for grain the fjords cannot grow.
  bergen: {
    id: 'bergen',
    name: 'Берген',
    produces: ['fish'],
    consumes: ['grain', 'salt', 'cloth'],
  },
  // Black Sea furs from Muscovy; the great city eats more grain than it grows.
  istanbul: {
    id: 'istanbul',
    name: 'Стамбул',
    produces: ['furs'],
    consumes: ['grain', 'wood', 'sugar'],
  },
} as const satisfies Record<PortId, Port>

/**
 * The great entrepôts keep this many times the usual stocks: a big lot moves
 * their prices only half as far, so a carrack can unload there whole.
 */
export const BIG_MARKET_DEPTH = 2

export const BIG_MARKETS: readonly PortId[] = [
  'lisbon',
  'seville',
  'venice',
  'genoa',
  'istanbul',
  'alexandria',
]

/** How many times the usual stocks a port's market holds; prices follow stock ÷ depth. */
export const marketDepth = (portId: PortId): number =>
  BIG_MARKETS.includes(portId) ? BIG_MARKET_DEPTH : 1

/** Target stock as a multiple of the good's reference stock, by role. */
export const TARGET_STOCK_FACTOR = {
  produces: 3,
  neutral: 1,
  consumes: 0.5,
} as const satisfies Record<GoodRole, number>

export const goodRole = (portId: PortId, goodId: GoodId): GoodRole => {
  const port: Port = PORTS[portId]
  if (port.produces.includes(goodId)) return 'produces'
  if (port.consumes.includes(goodId)) return 'consumes'
  return 'neutral'
}

/** Stock the port's market drifts back to each day. */
export const targetStock = (portId: PortId, goodId: GoodId): number =>
  Math.round(
    GOODS[goodId].referenceStock *
      TARGET_STOCK_FACTOR[goodRole(portId, goodId)] *
      marketDepth(portId),
  )

/** «Моряки з Генуї»: each port's name after «з», for the tavern. */
export const PORT_FROM = {
  lisbon: 'з Лісабона',
  antwerp: 'з Антверпена',
  genoa: 'з Генуї',
  gdansk: 'з Гданська',
  madeira: 'з Мадейри',
  alexandria: 'з Александрії',
  amsterdam: 'з Амстердама',
  london: 'з Лондона',
  seville: 'з Севільї',
  venice: 'з Венеції',
  marseille: 'з Марселя',
  lubeck: 'з Любека',
  bergen: 'з Бергена',
  istanbul: 'зі Стамбула',
} as const satisfies Record<PortId, string>

/** «до Генуї»: where travellers are bound. */
export const portTo = (portId: PortId): string => `до ${PORT_FROM[portId].replace(/^зі? /, '')}`
