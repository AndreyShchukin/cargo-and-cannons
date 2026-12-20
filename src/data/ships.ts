import type { PortId } from './ports.ts'

/** What a ship was built for, as the shipyard lists her. */
export type ShipRole = 'trade' | 'transport' | 'escort' | 'war' | 'corsair'

export const SHIP_TYPE_IDS = [
  'hoy',
  'caravel',
  'dhow',
  'flyboat',
  'pinnace',
  'fluyt',
  'galizabra',
  'ghurab',
  'junk',
  'shuinsen',
  'xebec',
  'hulk',
  'frigate',
  'nava',
  'galleon',
  'carrack',
  'galleass',
] as const

export type ShipTypeId = (typeof SHIP_TYPE_IDS)[number]

export type ShipType = {
  id: ShipTypeId
  name: string
  role: ShipRole
  /** Where such ships were built, for the shipyard's note. */
  origin: string
  /** Cargo units; cannons never take hold space. */
  hold: number
  /** Nautical miles a day. */
  speed: number
  /** Hull strength when new. */
  hull: number
  /** Gun ports: the most cannons she can mount. */
  gunPorts: number
  /** Least and most hands she sails with; crews come with step 3. */
  crew: { min: number; max: number }
  /** Ducats for the bare ship, without cannons. */
  price: number
  /**
   * Built for the open ocean. A coastal ship may cross it too, but storms
   * out there fall on her far more often.
   */
  oceanGoing: boolean
}

/**
 * Ships of 1550–1650, scaled to the game's hold units. Prices follow the
 * period's proportions: plain merchantmen cost little per unit of hold
 * (the Dutch fluyt least of all), armed ships far more, and the galleon
 * less than a carrack of her size.
 */
export const SHIP_TYPES = {
  hoy: {
    id: 'hoy',
    name: 'Хой',
    role: 'trade',
    origin: 'Англія, Нідерланди',
    hold: 100,
    speed: 85,
    hull: 60,
    gunPorts: 2,
    crew: { min: 6, max: 12 },
    price: 2500,
    oceanGoing: false,
  },
  caravel: {
    id: 'caravel',
    name: 'Каравела',
    role: 'trade',
    origin: 'Португалія',
    hold: 140,
    speed: 120,
    hull: 70,
    gunPorts: 6,
    crew: { min: 12, max: 25 },
    price: 4200,
    oceanGoing: true,
  },
  dhow: {
    id: 'dhow',
    name: 'Дау',
    role: 'trade',
    origin: 'Аравія, Перська затока',
    hold: 170,
    speed: 120,
    hull: 75,
    gunPorts: 4,
    crew: { min: 10, max: 20 },
    price: 4600,
    oceanGoing: true,
  },
  junk: {
    id: 'junk',
    name: 'Джонка',
    role: 'trade',
    origin: 'Фуцзянь, Гуандун',
    hold: 300,
    speed: 100,
    hull: 150,
    gunPorts: 8,
    crew: { min: 25, max: 50 },
    price: 9000,
    oceanGoing: true,
  },
  shuinsen: {
    id: 'shuinsen',
    name: 'Сюїнсен',
    role: 'trade',
    origin: 'Японія (Нагасакі)',
    hold: 260,
    speed: 105,
    hull: 170,
    gunPorts: 12,
    crew: { min: 30, max: 60 },
    price: 12000,
    oceanGoing: true,
  },
  flyboat: {
    id: 'flyboat',
    name: 'Флібот',
    role: 'transport',
    origin: 'Нідерланди, Фландрія',
    hold: 220,
    speed: 90,
    hull: 80,
    gunPorts: 4,
    crew: { min: 8, max: 16 },
    price: 5500,
    oceanGoing: false,
  },
  pinnace: {
    id: 'pinnace',
    name: 'Пінас',
    role: 'escort',
    origin: 'Нідерланди, Англія',
    hold: 120,
    speed: 115,
    hull: 100,
    gunPorts: 12,
    crew: { min: 25, max: 50 },
    price: 7200,
    oceanGoing: true,
  },
  fluyt: {
    id: 'fluyt',
    name: 'Флейт',
    role: 'trade',
    origin: 'Нідерланди',
    hold: 400,
    speed: 100,
    hull: 110,
    gunPorts: 6,
    crew: { min: 12, max: 25 },
    price: 10000,
    oceanGoing: true,
  },
  galizabra: {
    id: 'galizabra',
    name: 'Галісабра',
    role: 'trade',
    origin: 'Іспанія',
    hold: 200,
    speed: 125,
    hull: 120,
    gunPorts: 16,
    crew: { min: 30, max: 60 },
    price: 12500,
    oceanGoing: true,
  },
  ghurab: {
    id: 'ghurab',
    name: 'Гураб',
    role: 'trade',
    origin: 'Гуджарат, Малабар',
    hold: 280,
    speed: 95,
    hull: 170,
    gunPorts: 14,
    crew: { min: 30, max: 60 },
    price: 11500,
    oceanGoing: true,
  },
  xebec: {
    id: 'xebec',
    name: 'Шебека',
    role: 'corsair',
    origin: 'Барбарія',
    hold: 160,
    speed: 135,
    hull: 110,
    gunPorts: 20,
    crew: { min: 60, max: 120 },
    price: 12000,
    oceanGoing: false,
  },
  hulk: {
    id: 'hulk',
    name: 'Хольк',
    role: 'transport',
    origin: 'Ганза, Балтика',
    hold: 500,
    speed: 75,
    hull: 150,
    gunPorts: 10,
    crew: { min: 20, max: 40 },
    price: 14000,
    oceanGoing: true,
  },
  frigate: {
    id: 'frigate',
    name: 'Дюнкеркський фрегат',
    role: 'corsair',
    origin: 'Іспанські Нідерланди',
    hold: 200,
    speed: 125,
    hull: 150,
    gunPorts: 24,
    crew: { min: 70, max: 130 },
    price: 17000,
    oceanGoing: true,
  },
  nava: {
    id: 'nava',
    name: 'Нава',
    role: 'trade',
    origin: 'Генуя, Венеція',
    hold: 600,
    speed: 80,
    hull: 170,
    gunPorts: 16,
    crew: { min: 40, max: 80 },
    price: 21000,
    oceanGoing: true,
  },
  galleon: {
    id: 'galleon',
    name: 'Галеон',
    role: 'war',
    origin: 'Іспанія, Португалія',
    hold: 700,
    speed: 90,
    hull: 260,
    gunPorts: 36,
    crew: { min: 110, max: 220 },
    price: 38500,
    oceanGoing: true,
  },
  carrack: {
    id: 'carrack',
    name: 'Каракка',
    role: 'trade',
    origin: 'Португалія',
    hold: 900,
    speed: 75,
    hull: 230,
    gunPorts: 24,
    crew: { min: 90, max: 160 },
    price: 40500,
    oceanGoing: true,
  },
  galleass: {
    id: 'galleass',
    name: 'Галеас',
    role: 'war',
    origin: 'Венеція, Іспанія',
    hold: 300,
    speed: 85,
    hull: 280,
    gunPorts: 40,
    crew: { min: 220, max: 350 },
    price: 48000,
    oceanGoing: false,
  },
} as const satisfies Record<ShipTypeId, ShipType>

export const ROLE_NAME = {
  trade: 'торговий',
  transport: 'транспорт',
  escort: 'супровід',
  war: 'військовий',
  corsair: 'корсарський',
} as const satisfies Record<ShipRole, string>

/** Each shipyard builds the ships of its own country. */
export const SHIPYARD_TYPES = {
  lisbon: ['caravel', 'galleon', 'carrack'],
  antwerp: ['hoy', 'flyboat', 'pinnace', 'fluyt', 'frigate'],
  genoa: ['nava', 'galleass'],
  gdansk: ['flyboat', 'hulk'],
  madeira: ['caravel'],
  alexandria: ['xebec'],
  amsterdam: ['hoy', 'fluyt', 'pinnace', 'frigate'],
  london: ['pinnace', 'galleon', 'frigate'],
  seville: ['galleon', 'caravel', 'carrack', 'galizabra'],
  venice: ['galleass', 'nava'],
  marseille: ['xebec', 'nava'],
  lubeck: ['hulk', 'flyboat'],
  bergen: ['hoy'],
  istanbul: ['xebec', 'galleass'],
  angra: ['caravel'],
  ribeiraGrande: [],
  elmina: [],
  arkhangelsk: ['hulk'],
  havana: ['galleon', 'galizabra'],
  veracruz: [],
  cartagena: [],
  salvador: [],
  recife: [],
  mozambique: [],
  mocha: ['dhow'],
  hormuz: ['dhow'],
  surat: ['ghurab'],
  goa: ['carrack', 'galleon'],
  cochin: ['carrack', 'ghurab'],
  colombo: [],
  malacca: [],
  bantam: ['junk'],
  ambon: [],
  macao: ['junk'],
  nagasaki: ['shuinsen'],
  manila: ['galleon', 'junk'],
  acapulco: [],
} as const satisfies Record<PortId, readonly ShipTypeId[]>

/** The player's old barge at the start of the game. */
export const STARTING_SHIP_TYPE: ShipTypeId = 'hoy'

/** Share of a ship's price the yard pays for the old one, scaled by her hull. */
export const TRADE_IN_SHARE = 0.5

/** Share of an ordered ship's price paid when ordering; the rest on collection. */
export const ORDER_DEPOSIT_SHARE = 0.3

/** Days to build a ship to order: a base plus one day per this many ducats, at most the cap. */
export const BUILD_DAYS = { base: 10, ducatsPerDay: 1200, max: 45 } as const

/** Ships ready for sale in a yard, and how often the yard launches new ones. */
export const YARD_STOCK = { min: 1, max: 2, restockMinDays: 20, restockMaxDays: 30 } as const

/** Ducats for one cannon at any yard, and the share a yard pays to take one back. */
export const CANNON_PRICE = 200
export const CANNON_BUYBACK_SHARE = 0.5

/** A full repair, from a wrecked hull to new, costs this share of the ship's price. */
export const FULL_REPAIR_SHARE = 0.25

/** Each day a ship costs this share of her price in upkeep: tar, rigging, sails, anchors. */
export const DAILY_UPKEEP_SHARE = 0.0025

/**
 * Anchorage and tonnage dues for each call at a port: a fee for any ship
 * plus a share of her price, so a galleon pays some ten times a hoy.
 * A friend of the port's country pays less, an enemy more.
 */
export const PORT_DUES = { base: 5, priceShare: 0.003, friend: 0.5, enemy: 1.5 } as const
