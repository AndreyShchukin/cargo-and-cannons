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
  'ivory',
  'tobacco',
  'silver',
  'cochineal',
  'cocoa',
  'calico',
  'indigo',
  'coffee',
  'fineSpices',
  'silk',
  'porcelain',
  'potash',
  'beer',
  'stockfish',
  'biscuit',
  'sherry',
  'refinedSugar',
  'dyedCloth',
  'tapestry',
  'soda',
  'oliveOil',
  'soap',
  'glass',
  'carpets',
  'velvet',
  'chintz',
  'arrack',
  'lacquer',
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
   * pay more (see `FAR_STOCK`, `FAR_PRICE`). Ivory comes from the Gold Coast;
   * tobacco, silver, cochineal and cocoa from the New World; calico, indigo,
   * coffee and the fine spices from the Indian Ocean.
   */
  home: RegionId
  /**
   * Other regions where the good also grows and is priced as at home: pepper
   * on the Malabar coast, salt in the Gulf.
   */
  grownIn?: readonly RegionId[]
}

/** The goods every European and Mediterranean market has dealt in from the start. */
const EUROPE = ['europe'] as const

/**
 * A workshop's own good: dealt in only where it is made and where a town needs
 * it, so that other markets' lists stay short.
 */
const NOWHERE = [] as const

/** The goods of the Indian Ocean, from the Red Sea to Ceylon. */
const INDIAN = ['indian'] as const

/** The goods of the Far East, from Malacca to Japan. */
const FAR_EAST = ['farEast'] as const

/** Pepper grows on Malabar and on Sumatra and Java alike. */
const INDIES = ['indian', 'farEast'] as const

/** The colonial goods of Spanish and Portuguese America. */
const NEW_WORLD = ['newWorld'] as const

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
    grownIn: FAR_EAST,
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
    grownIn: FAR_EAST,
  },
  spices: {
    id: 'spices',
    name: 'Спеції',
    kind: 'raw',
    basePrice: 60,
    referenceStock: 240,
    markets: EUROPE,
    home: 'europe',
    grownIn: INDIES,
  },
  salt: {
    id: 'salt',
    name: 'Сіль',
    kind: 'raw',
    basePrice: 8,
    referenceStock: 700,
    markets: EUROPE,
    home: 'europe',
    grownIn: INDIAN,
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
  // Elephant tusks bought on the Gold Coast for cloth and brandy, carved in
  // Lisbon and Antwerp into crucifixes, combs and salt cellars.
  ivory: {
    id: 'ivory',
    name: 'Слонова кістка',
    kind: 'raw',
    basePrice: 80,
    referenceStock: 160,
    markets: ['atlantic'],
    home: 'atlantic',
  },
  // Cuban and Bahian leaf: smoked by sailors first, then the rage of
  // Amsterdam, London and Istanbul's coffee-less pipe houses.
  tobacco: {
    id: 'tobacco',
    name: 'Тютюн',
    kind: 'raw',
    basePrice: 40,
    referenceStock: 400,
    markets: NEW_WORLD,
    home: 'newWorld',
  },
  // Bars and pieces of eight from Potosí and Zacatecas, shipped through
  // Cartagena and Veracruz; Genoa's bankers took much of it in Seville.
  silver: {
    id: 'silver',
    name: 'Срібло',
    kind: 'raw',
    basePrice: 90,
    referenceStock: 240,
    markets: NEW_WORLD,
    home: 'newWorld',
    // Japan's mines at Iwami fed China as much silver as Mexico did.
    grownIn: FAR_EAST,
  },
  // Dried insects from Oaxaca giving the finest crimson: worth its weight in silver to dyers.
  cochineal: {
    id: 'cochineal',
    name: 'Кошеніль',
    kind: 'raw',
    basePrice: 120,
    referenceStock: 160,
    markets: NEW_WORLD,
    home: 'newWorld',
  },
  // Beans for chocolate, drunk in 1600 only in Spain and its colonies.
  cocoa: {
    id: 'cocoa',
    name: 'Какао',
    kind: 'raw',
    basePrice: 35,
    referenceStock: 400,
    markets: NEW_WORLD,
    home: 'newWorld',
  },
  // Gujarat's printed cottons: the cloth Africa, Arabia and the Spice Islands bought.
  calico: {
    id: 'calico',
    name: 'Ситець',
    kind: 'raw',
    basePrice: 30,
    referenceStock: 500,
    markets: INDIAN,
    home: 'indian',
  },
  // Blue dye cakes from Gujarat's fields, pressing hard on Europe's woad.
  indigo: {
    id: 'indigo',
    name: 'Індиго',
    kind: 'raw',
    basePrice: 55,
    referenceStock: 300,
    markets: INDIAN,
    home: 'indian',
  },
  // Yemen's beans, shipped from Mocha to Cairo and Istanbul's coffee houses.
  coffee: {
    id: 'coffee',
    name: 'Кава',
    kind: 'raw',
    basePrice: 45,
    referenceStock: 400,
    markets: INDIAN,
    home: 'indian',
  },
  // Cinnamon of Ceylon, cloves and nutmeg of the Moluccas: dearer than pepper by far.
  fineSpices: {
    id: 'fineSpices',
    name: 'Тонкі прянощі',
    kind: 'raw',
    basePrice: 150,
    referenceStock: 140,
    markets: INDIAN,
    home: 'indian',
    grownIn: FAR_EAST,
  },
  // Raw and woven silk of China, brought to Macao and Manila by the junks.
  silk: {
    id: 'silk',
    name: 'Шовк',
    kind: 'raw',
    basePrice: 110,
    referenceStock: 180,
    markets: FAR_EAST,
    home: 'farEast',
  },
  // Blue-and-white Ming ware, packed in tea and straw by the thousand.
  porcelain: {
    id: 'porcelain',
    name: 'Порцеляна',
    kind: 'raw',
    basePrice: 70,
    referenceStock: 260,
    markets: FAR_EAST,
    home: 'farEast',
  },
  // Ash lye boiled dry: soap, glass and bleached linen all ask for it.
  potash: {
    id: 'potash',
    name: 'Поташ',
    kind: 'crafted',
    basePrice: 36,
    referenceStock: 400,
    markets: NOWHERE,
    home: 'europe',
  },
  beer: {
    id: 'beer',
    name: 'Пиво',
    kind: 'crafted',
    basePrice: 17,
    referenceStock: 700,
    markets: NOWHERE,
    home: 'europe',
  },
  // Cod dried on racks in the northern wind until it keeps for years.
  stockfish: {
    id: 'stockfish',
    name: 'Стокфіш',
    kind: 'crafted',
    basePrice: 52,
    referenceStock: 400,
    markets: NOWHERE,
    home: 'europe',
  },
  // Bread baked twice, the ships' and garrisons' daily ration.
  biscuit: {
    id: 'biscuit',
    name: 'Сухарі',
    kind: 'crafted',
    basePrice: 30,
    referenceStock: 520,
    markets: NOWHERE,
    home: 'europe',
  },
  sherry: {
    id: 'sherry',
    name: 'Херес',
    kind: 'crafted',
    basePrice: 46,
    referenceStock: 320,
    markets: NOWHERE,
    home: 'europe',
  },
  // White loaves boiled twice from raw cane sugar.
  refinedSugar: {
    id: 'refinedSugar',
    name: 'Рафінад',
    kind: 'crafted',
    basePrice: 68,
    referenceStock: 300,
    markets: NOWHERE,
    home: 'europe',
  },
  // London's white broadcloth, dyed and dressed at home.
  dyedCloth: {
    id: 'dyedCloth',
    name: 'Фарбоване сукно',
    kind: 'crafted',
    basePrice: 80,
    referenceStock: 260,
    markets: NOWHERE,
    home: 'europe',
  },
  // Flemish hangings for palace walls.
  tapestry: {
    id: 'tapestry',
    name: 'Гобелени',
    kind: 'crafted',
    basePrice: 170,
    referenceStock: 110,
    markets: NOWHERE,
    home: 'europe',
  },
  // Ash of the salt-marsh plants of Egypt, for glass and soap.
  soda: {
    id: 'soda',
    name: 'Сода',
    kind: 'raw',
    basePrice: 16,
    referenceStock: 480,
    markets: NOWHERE,
    home: 'europe',
  },
  // For the table, the lamp and the soap boilers.
  oliveOil: {
    id: 'oliveOil',
    name: 'Оливкова олія',
    kind: 'raw',
    basePrice: 22,
    referenceStock: 420,
    markets: NOWHERE,
    home: 'europe',
  },
  // Hard Marseille soap of olive oil and soda.
  soap: {
    id: 'soap',
    name: 'Мило',
    kind: 'crafted',
    basePrice: 44,
    referenceStock: 420,
    markets: NOWHERE,
    home: 'europe',
  },
  // Clear Murano glass.
  glass: {
    id: 'glass',
    name: 'Скло',
    kind: 'crafted',
    basePrice: 78,
    referenceStock: 280,
    markets: NOWHERE,
    home: 'europe',
  },
  // Ottoman knotted carpets.
  carpets: {
    id: 'carpets',
    name: 'Килими',
    kind: 'crafted',
    basePrice: 165,
    referenceStock: 140,
    markets: NOWHERE,
    home: 'europe',
  },
  // Black Genoese velvet, the dearest cloth there is.
  velvet: {
    id: 'velvet',
    name: 'Оксамит',
    kind: 'crafted',
    basePrice: 350,
    referenceStock: 90,
    markets: NOWHERE,
    home: 'europe',
  },
  // Gujarat calico, printed and dyed.
  chintz: {
    id: 'chintz',
    name: 'Набивний ситець',
    kind: 'crafted',
    basePrice: 74,
    referenceStock: 360,
    markets: NOWHERE,
    home: 'indian',
  },
  // The strong drink of the East, here made of sugar.
  arrack: {
    id: 'arrack',
    name: 'Арак',
    kind: 'crafted',
    basePrice: 55,
    referenceStock: 320,
    markets: NOWHERE,
    home: 'farEast',
  },
  // Namban chests, black lacquer with silver and shell.
  lacquer: {
    id: 'lacquer',
    name: 'Лакові скрині',
    kind: 'crafted',
    basePrice: 95,
    referenceStock: 140,
    markets: NOWHERE,
    home: 'farEast',
  },
} as const satisfies Record<GoodId, Good>
