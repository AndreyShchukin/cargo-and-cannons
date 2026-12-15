import { GOOD_IDS, GOODS, type GoodId } from './goods.ts'
import { farPrice, farStock, regionHops, type RegionId } from './regions.ts'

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
  'angra',
  'ribeiraGrande',
  'elmina',
  'arkhangelsk',
  'havana',
  'veracruz',
  'cartagena',
  'salvador',
  'recife',
] as const

export type PortId = (typeof PORT_IDS)[number]

/** How a port relates to a good: it decides the stock the port drifts back to. */
export type GoodRole = 'produces' | 'consumes' | 'neutral'

export type Port = {
  id: PortId
  name: string
  /** The trading region the port belongs to; Madeira trades with Europe. */
  region: RegionId
  produces: readonly GoodId[]
  consumes: readonly GoodId[]
}

export const PORTS = {
  lisbon: {
    id: 'lisbon',
    name: 'Лісабон',
    region: 'europe',
    produces: ['wine'],
    consumes: ['spices', 'sugar', 'fish', 'ivory'],
  },
  antwerp: {
    id: 'antwerp',
    name: 'Антверпен',
    region: 'europe',
    produces: ['cloth'],
    consumes: ['wine', 'sugar', 'furs', 'cochineal'],
  },
  // The 1590s famines brought Baltic grain to Italy by the shipload, and
  // Genoese houses in Alexandria shipped pepper home past Venice.
  genoa: {
    id: 'genoa',
    name: 'Генуя',
    region: 'europe',
    produces: ['cloth', 'wine'],
    consumes: ['wood', 'grain', 'spices', 'silver'],
  },
  gdansk: {
    id: 'gdansk',
    name: 'Гданськ',
    region: 'europe',
    produces: ['wood', 'grain'],
    consumes: ['wine', 'cloth'],
  },
  madeira: {
    id: 'madeira',
    name: 'Мадейра',
    region: 'europe',
    produces: ['sugar'],
    consumes: ['grain', 'cloth'],
  },
  alexandria: {
    id: 'alexandria',
    name: 'Александрія',
    region: 'europe',
    // Red Sea pepper and the sugar cane of the Nile delta; no timber, and the
    // pashas' households wore Muscovy sable brought round through Istanbul.
    produces: ['spices', 'sugar'],
    consumes: ['wood', 'cloth', 'furs'],
  },
  // Herring and Leiden cloth; the Baltic grain and Biscay salt come in.
  amsterdam: {
    id: 'amsterdam',
    name: 'Амстердам',
    region: 'europe',
    produces: ['fish', 'cloth'],
    consumes: ['grain', 'salt', 'wood', 'tobacco'],
  },
  london: {
    id: 'london',
    name: 'Лондон',
    region: 'europe',
    produces: ['cloth'],
    consumes: ['wine', 'sugar', 'furs', 'tobacco', 'cochineal'],
  },
  // The Indies fleet's harbour, with the salt pans of Cádiz Bay nearby.
  seville: {
    id: 'seville',
    name: 'Севілья',
    region: 'europe',
    produces: ['salt', 'wine'],
    consumes: ['cloth', 'wood', 'fish', 'cocoa', 'silver'],
  },
  venice: {
    id: 'venice',
    name: 'Венеція',
    region: 'europe',
    produces: ['salt', 'cloth'],
    consumes: ['grain', 'furs', 'fish', 'cochineal'],
  },
  marseille: {
    id: 'marseille',
    name: 'Марсель',
    region: 'europe',
    produces: ['wine', 'salt'],
    consumes: ['spices', 'grain'],
  },
  // Lüneburg salt and Novgorod furs pass through the Hansa's capital.
  lubeck: {
    id: 'lubeck',
    name: 'Любек',
    region: 'europe',
    produces: ['salt', 'furs'],
    consumes: ['wine', 'cloth', 'spices'],
  },
  // Stockfish from the Lofoten, for grain the fjords cannot grow.
  bergen: {
    id: 'bergen',
    name: 'Берген',
    region: 'europe',
    produces: ['fish'],
    consumes: ['grain', 'salt', 'cloth'],
  },
  // Black Sea furs from Muscovy; the great city eats more grain than it grows.
  istanbul: {
    id: 'istanbul',
    name: 'Стамбул',
    region: 'europe',
    produces: ['furs'],
    consumes: ['grain', 'wood', 'sugar', 'tobacco'],
  },
  // Terceira in the Azores: where the treasure fleets and the India carracks
  // took on water and bread on the way home.
  angra: {
    id: 'angra',
    name: 'Ангра',
    region: 'atlantic',
    produces: ['grain'],
    consumes: ['wine', 'cloth'],
  },
  // Santiago in the Cape Verde islands: salt pans, water and meat before the equator.
  ribeiraGrande: {
    id: 'ribeiraGrande',
    name: 'Рібейра-Гранде',
    region: 'atlantic',
    produces: ['salt'],
    consumes: ['wine', 'grain', 'cloth'],
  },
  // São Jorge da Mina on the Gold Coast: tusks traded for cloth and spirits.
  elmina: {
    id: 'elmina',
    name: 'Ельміна',
    region: 'atlantic',
    produces: ['ivory'],
    consumes: ['cloth', 'brandy'],
  },
  // Muscovy's one sea gate since 1584, on the White Sea: sable and timber
  // for English and Dutch cloth, wine and salt. Its goods are European ones.
  arkhangelsk: {
    id: 'arkhangelsk',
    name: 'Архангельськ',
    region: 'europe',
    produces: ['furs', 'wood'],
    consumes: ['cloth', 'wine', 'salt'],
  },
  // Where the treasure fleets gathered each spring before the run home
  // through the Florida Strait; Cuban leaf and hardwood, hungry for Europe's goods.
  havana: {
    id: 'havana',
    name: 'Гавана',
    region: 'newWorld',
    produces: ['tobacco', 'wood'],
    consumes: ['wine', 'cloth', 'grain'],
  },
  // New Spain's one port: the fleet fair for Mexican silver, cochineal and cocoa.
  veracruz: {
    id: 'veracruz',
    name: 'Веракрус',
    region: 'newWorld',
    produces: ['silver', 'cochineal', 'cocoa'],
    consumes: ['wine', 'cloth'],
  },
  // Walled port of the Tierra Firme fleet, where Peru's silver came down from Portobelo.
  cartagena: {
    id: 'cartagena',
    name: 'Картахена',
    region: 'newWorld',
    produces: ['silver'],
    consumes: ['wine', 'cloth', 'grain'],
  },
  // Salvador da Bahia, capital of Portuguese Brazil: sugar mills and tobacco.
  salvador: {
    id: 'salvador',
    name: 'Сальвадор',
    region: 'newWorld',
    produces: ['sugar', 'tobacco'],
    consumes: ['wine', 'cloth', 'brandy'],
  },
  // Pernambuco, the greatest sugar country in the world around 1600.
  recife: {
    id: 'recife',
    name: 'Ресіфі',
    region: 'newWorld',
    produces: ['sugar'],
    consumes: ['grain', 'cloth', 'salt'],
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
  // The treasure fleets loaded and unloaded whole at Havana and at the Veracruz fair.
  'havana',
  'veracruz',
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

/** Hops from the good's home region to the port's (0 = at home). */
export const hopsFromHome = (portId: PortId, goodId: GoodId): number =>
  regionHops(GOODS[goodId].home, PORTS[portId].region)

/** How a port prices one good: its market depth and the markup for a good far from home. */
export type Pricing = { depth: number; markup: number }

export const pricingAt = (portId: PortId, goodId: GoodId): Pricing => ({
  depth: marketDepth(portId),
  markup: farPrice(hopsFromHome(portId, goodId)),
})

/**
 * The port's usual stock of a good, before its role: market depth, and less
 * of a good the further it is from home.
 */
export const usualStock = (portId: PortId, goodId: GoodId): number =>
  GOODS[goodId].referenceStock * marketDepth(portId) * farStock(hopsFromHome(portId, goodId))

/** Stock the port's market drifts back to each day. */
export const targetStock = (portId: PortId, goodId: GoodId): number =>
  Math.round(usualStock(portId, goodId) * TARGET_STOCK_FACTOR[goodRole(portId, goodId)])

/**
 * Goods the port's market deals in: those its region trades, and any it makes
 * or needs. The market shows these, and whatever the captain brings in.
 */
export const tradedGoods = (portId: PortId): GoodId[] =>
  GOOD_IDS.filter(
    (goodId) =>
      goodRole(portId, goodId) !== 'neutral' ||
      GOODS[goodId].markets.some((region) => region === PORTS[portId].region),
  )

/** Why a port lets no ship in. */
export type PortClosure = 'plague'

/** Ports shut to every ship, for good: Arkhangelsk lies under the plague. */
export const CLOSED_PORTS: Partial<Record<PortId, PortClosure>> = { arkhangelsk: 'plague' }

export const isPortOpen = (portId: PortId): boolean => CLOSED_PORTS[portId] === undefined

/** Ports a ship may put into. */
export const OPEN_PORT_IDS: readonly PortId[] = PORT_IDS.filter(isPortOpen)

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
  angra: 'з Ангри',
  ribeiraGrande: 'з Рібейра-Гранде',
  elmina: 'з Ельміни',
  arkhangelsk: 'з Архангельська',
  havana: 'з Гавани',
  veracruz: 'з Веракруса',
  cartagena: 'з Картахени',
  salvador: 'з Сальвадора',
  recife: 'з Ресіфі',
} as const satisfies Record<PortId, string>

/** «до Генуї»: where travellers are bound. */
export const portTo = (portId: PortId): string => `до ${PORT_FROM[portId].replace(/^зі? /, '')}`
