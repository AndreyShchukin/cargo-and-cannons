import { GOOD_IDS, GOODS, type Good, type GoodId } from './goods.ts'
import { farPrice, farStock, regionHops, type RegionId } from './regions.ts'
import { workshopGoods, workshopsIn } from './workshops.ts'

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
  'mozambique',
  'mocha',
  'hormuz',
  'surat',
  'goa',
  'cochin',
  'colombo',
  'malacca',
  'bantam',
  'ambon',
  'macao',
  'nagasaki',
  'manila',
  'acapulco',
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
    consumes: [
      'spices',
      'sugar',
      'fish',
      'ivory',
      'fineSpices',
      'porcelain',
      'stockfish',
      'glass',
      'lacquer',
    ],
  },
  antwerp: {
    id: 'antwerp',
    name: 'Антверпен',
    region: 'europe',
    produces: ['cloth'],
    consumes: ['wine', 'sugar', 'furs', 'cochineal', 'rum', 'potash', 'sherry'],
  },
  // The 1590s famines brought Baltic grain to Italy by the shipload, and
  // Genoese houses in Alexandria shipped pepper home past Venice.
  genoa: {
    id: 'genoa',
    name: 'Генуя',
    region: 'europe',
    produces: ['cloth', 'wine', 'oliveOil'],
    consumes: ['wood', 'grain', 'spices', 'silver', 'soda', 'carpets'],
  },
  gdansk: {
    id: 'gdansk',
    name: 'Гданськ',
    region: 'europe',
    produces: ['wood', 'grain'],
    consumes: ['wine', 'cloth', 'beer', 'sherry', 'refinedSugar'],
  },
  madeira: {
    id: 'madeira',
    name: 'Мадейра',
    region: 'europe',
    produces: ['sugar'],
    consumes: ['grain', 'cloth', 'biscuit'],
  },
  alexandria: {
    id: 'alexandria',
    name: 'Александрія',
    region: 'europe',
    // Red Sea pepper and the sugar cane of the Nile delta; no timber, and the
    // pashas' households wore Muscovy sable brought round through Istanbul.
    produces: ['spices', 'sugar', 'soda'],
    consumes: ['wood', 'cloth', 'furs', 'coffee', 'soap', 'glass', 'velvet'],
  },
  // Herring and Leiden cloth; the Baltic grain and Biscay salt come in.
  amsterdam: {
    id: 'amsterdam',
    name: 'Амстердам',
    region: 'europe',
    produces: ['fish', 'cloth'],
    consumes: [
      'grain',
      'salt',
      'wood',
      'tobacco',
      'indigo',
      'fineSpices',
      'porcelain',
      'brandy',
      'potash',
      'sherry',
      'carpets',
      'chintz',
    ],
  },
  london: {
    id: 'london',
    name: 'Лондон',
    region: 'europe',
    produces: ['cloth'],
    consumes: [
      'wine',
      'sugar',
      'furs',
      'tobacco',
      'cochineal',
      'indigo',
      'calico',
      'rum',
      'potash',
      'sherry',
      'refinedSugar',
      'glass',
      'carpets',
      'velvet',
      'chintz',
    ],
  },
  // The Indies fleet's harbour, with the salt pans of Cádiz Bay nearby.
  seville: {
    id: 'seville',
    name: 'Севілья',
    region: 'europe',
    produces: ['salt', 'wine', 'oliveOil'],
    consumes: [
      'cloth',
      'wood',
      'fish',
      'cocoa',
      'silver',
      'silk',
      'stockfish',
      'tapestry',
      'velvet',
      'lacquer',
    ],
  },
  venice: {
    id: 'venice',
    name: 'Венеція',
    region: 'europe',
    produces: ['salt', 'cloth'],
    consumes: [
      'grain',
      'furs',
      'fish',
      'cochineal',
      'indigo',
      'coffee',
      'fineSpices',
      'silk',
      'stockfish',
      'refinedSugar',
      'tapestry',
      'soda',
      'oliveOil',
    ],
  },
  marseille: {
    id: 'marseille',
    name: 'Марсель',
    region: 'europe',
    produces: ['wine', 'salt', 'oliveOil'],
    consumes: ['spices', 'grain', 'refinedSugar', 'dyedCloth', 'soda'],
  },
  // Lüneburg salt and Novgorod furs pass through the Hansa's capital.
  lubeck: {
    id: 'lubeck',
    name: 'Любек',
    region: 'europe',
    produces: ['salt', 'furs'],
    consumes: ['wine', 'cloth', 'spices', 'refinedSugar', 'dyedCloth', 'oliveOil'],
  },
  // Stockfish from the Lofoten, for grain the fjords cannot grow.
  bergen: {
    id: 'bergen',
    name: 'Берген',
    region: 'europe',
    produces: ['fish'],
    consumes: ['grain', 'salt', 'cloth', 'brandy', 'beer', 'dyedCloth'],
  },
  // Black Sea furs from Muscovy; the great city eats more grain than it grows.
  istanbul: {
    id: 'istanbul',
    name: 'Стамбул',
    region: 'europe',
    produces: ['furs'],
    consumes: [
      'grain',
      'wood',
      'sugar',
      'tobacco',
      'coffee',
      'porcelain',
      'dyedCloth',
      'soap',
      'glass',
      'velvet',
    ],
  },
  // Terceira in the Azores: where the treasure fleets and the India carracks
  // took on water and bread on the way home.
  angra: {
    id: 'angra',
    name: 'Ангра',
    region: 'atlantic',
    produces: ['grain'],
    consumes: ['wine', 'cloth', 'biscuit'],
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
    consumes: ['cloth', 'brandy', 'calico', 'biscuit'],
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
    consumes: ['wine', 'cloth', 'grain', 'biscuit', 'sherry', 'oliveOil', 'soap'],
  },
  // New Spain's one port: the fleet fair for Mexican silver, cochineal and cocoa.
  veracruz: {
    id: 'veracruz',
    name: 'Веракрус',
    region: 'newWorld',
    produces: ['silver', 'cochineal', 'cocoa'],
    consumes: ['wine', 'cloth', 'sherry', 'glass', 'velvet'],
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
  // Ilha de Moçambique: the Carreira's stop for water, food and the coast's ivory.
  mozambique: {
    id: 'mozambique',
    name: 'Мозамбік',
    region: 'indian',
    produces: ['ivory'],
    consumes: ['calico', 'wine', 'grain', 'biscuit', 'chintz'],
  },
  // Yemen's port under the Ottomans: the only coffee in the world came through it.
  mocha: {
    id: 'mocha',
    name: 'Мокка',
    region: 'indian',
    produces: ['coffee'],
    consumes: ['calico', 'spices', 'chintz'],
  },
  // The Portuguese island fortress at the mouth of the Gulf: salt, pearls and Persia's trade.
  hormuz: {
    id: 'hormuz',
    name: 'Ормуз',
    region: 'indian',
    produces: ['salt', 'silk'],
    consumes: ['spices', 'cloth', 'silver', 'chintz'],
  },
  // The Mughals' great port: Gujarat's calico and indigo for silver from everywhere.
  surat: {
    id: 'surat',
    name: 'Сурат',
    region: 'indian',
    produces: ['calico', 'indigo'],
    consumes: ['silver', 'ivory', 'cloth'],
  },
  // Golden Goa, capital of Portuguese India: pepper out, silver, wine and ivory in.
  goa: {
    id: 'goa',
    name: 'Гоа',
    region: 'indian',
    produces: ['spices'],
    consumes: ['silver', 'wine', 'ivory', 'glass', 'arrack', 'lacquer'],
  },
  // On the Malabar coast, where pepper was cheapest of all.
  cochin: {
    id: 'cochin',
    name: 'Кочин',
    region: 'indian',
    produces: ['spices', 'fineSpices'],
    consumes: ['silver', 'calico'],
  },
  // The Portuguese fort on Ceylon, by the cinnamon gardens.
  colombo: {
    id: 'colombo',
    name: 'Коломбо',
    region: 'indian',
    produces: ['fineSpices'],
    consumes: ['calico', 'grain'],
  },
  // The Portuguese key to the Straits: Sumatra's pepper for Gujarat's cloth.
  malacca: {
    id: 'malacca',
    name: 'Малакка',
    region: 'farEast',
    produces: ['spices'],
    consumes: ['calico', 'silver', 'chintz', 'arrack'],
  },
  // Banten on Java: a sultan's free pepper market, where the Dutch first came in 1596.
  bantam: {
    id: 'bantam',
    name: 'Бантам',
    region: 'farEast',
    produces: ['spices', 'sugar'],
    consumes: ['calico', 'silver', 'porcelain', 'chintz'],
  },
  // The Portuguese fort on Ambon, by the clove and nutmeg islands.
  ambon: {
    id: 'ambon',
    name: 'Амбон',
    region: 'farEast',
    produces: ['fineSpices'],
    consumes: ['calico', 'grain', 'chintz', 'arrack'],
  },
  // Leased from the Ming: China's silk and porcelain, paid for only in silver.
  macao: {
    id: 'macao',
    name: 'Макао',
    region: 'farEast',
    produces: ['silk', 'porcelain'],
    consumes: ['silver', 'spices', 'fineSpices', 'glass', 'arrack', 'lacquer'],
  },
  // Where the Black Ship from Macao traded Chinese silk for Japanese silver.
  nagasaki: {
    id: 'nagasaki',
    name: 'Нагасакі',
    region: 'farEast',
    produces: ['silver', 'wood'],
    consumes: ['silk', 'porcelain'],
  },
  // Spain's Asian port: the Chinese junks' silk and porcelain for Mexican silver.
  manila: {
    id: 'manila',
    name: 'Маніла',
    region: 'farEast',
    produces: ['silk', 'porcelain'],
    consumes: ['silver', 'arrack'],
  },
  // New Spain's Pacific port, the Manila galleon's landfall.
  acapulco: {
    id: 'acapulco',
    name: 'Акапулько',
    region: 'newWorld',
    produces: ['silver', 'cocoa'],
    consumes: ['silk', 'porcelain'],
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
  // Goa and Surat were the Indian Ocean's great marts: a carrack unloaded there whole.
  'goa',
  'surat',
  // Macao and Manila, where whole junk fleets and galleons loaded silk.
  'macao',
  'manila',
]

/**
 * Every market keeps this share of the goods' reference stocks. Thinner
 * markets keep the same resting prices but move further for each unit bought
 * or sold, so a full hold of one good into one port eats its own margin.
 */
export const MARKET_SCALE = 0.6

/** How many times the usual stocks a port's market holds; prices follow stock ÷ depth. */
export const marketDepth = (portId: PortId): number =>
  (BIG_MARKETS.includes(portId) ? BIG_MARKET_DEPTH : 1) * MARKET_SCALE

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

/** Hops from the good's nearest home region to the port's (0 = at home). */
export const hopsFromHome = (portId: PortId, goodId: GoodId): number => {
  const good: Good = GOODS[goodId]
  const { home, grownIn = [] } = good
  const region = PORTS[portId].region
  return Math.min(regionHops(home, region), ...grownIn.map((other) => regionHops(other, region)))
}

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
 * Goods the port's market deals in: those its region trades, any it makes or
 * needs, and what the workshops for sale there take in and give out. The
 * market shows these, and whatever the captain brings in.
 */
export const tradedGoods = (portId: PortId): GoodId[] =>
  GOOD_IDS.filter(
    (goodId) =>
      goodRole(portId, goodId) !== 'neutral' ||
      workshopsIn(portId).some((workshop) => workshopGoods(workshop).includes(goodId)) ||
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
  mozambique: 'з Мозамбіку',
  mocha: 'з Мокки',
  hormuz: 'з Ормуза',
  surat: 'із Сурата',
  goa: 'з Гоа',
  cochin: 'з Кочина',
  colombo: 'з Коломбо',
  malacca: 'з Малакки',
  bantam: 'з Бантама',
  ambon: 'з Амбона',
  macao: 'з Макао',
  nagasaki: 'з Нагасакі',
  manila: 'з Маніли',
  acapulco: 'з Акапулько',
} as const satisfies Record<PortId, string>

/** «Генуї»: the port's name in the genitive, for «до» and «біля». */
export const portOf = (portId: PortId): string => PORT_FROM[portId].replace(/^(з|зі|із) /, '')

/** «до Генуї»: where travellers are bound. */
export const portTo = (portId: PortId): string => `до ${portOf(portId)}`
