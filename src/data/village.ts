import type { GoodId } from './goods.ts'

/** The village: the second age of the town on the island. */

/** Captain's level from which the camp can become a village. */
export const VILLAGE_LEVEL = 10

/** Longest name the player can give the town. */
export const TOWN_NAME_LENGTH = 24

/** Names to choose from when none comes to mind; the first is written in already. */
export const TOWN_NAMES = ['Туманна пристань', 'Дзвін', 'Новий берег', 'Сорок вогнищ'] as const

/** People the village has room for, and needs to become a small town. */
export const VILLAGE_PEOPLE = 150

/** People's requests to meet before the village can become a small town. */
export const REQUESTS_FOR_TOWN = 3

/** The village has fields besides its gardens: this share of its bread must still come by sea. */
export const VILLAGE_GRAIN_SHARE = 0.3

/** Grain the village can keep once the market's cellars are dug. */
export const MARKET_GRAIN_ROOM = 120

/** Experience for founding the village, for each settler brought, each request met, and the strangers' boat. */
export const FOUNDING_XP = 300
export const SETTLER_XP = 5
export const REQUEST_XP = 150
export const BOAT_XP = 100

/** Settlers look for a ship in this share of taverns; those who do wait this many days. */
export const SETTLERS_CHANCE = 0.4
export const SETTLERS_STAY_DAYS = 10
export const SETTLERS_SIZE = { min: 8, max: 18 } as const

/** Who they are: what one row in the tavern says of them. */
export const SETTLER_KINDS = [
  'Погорільці',
  'Родина теслі',
  'Ткачі з дітьми',
  'Рибалки без човна',
  'Утікачі від війни',
  'Пекар із родиною',
  'Мандрівні музики',
  'Вигнанці за віру',
] as const

/** Days between one request met and the next one asked. */
export const REQUEST_PAUSE_DAYS = 10

export const RESIDENT_IDS = ['ilse', 'tome', 'beatris', 'yusuf'] as const

export type ResidentId = (typeof RESIDENT_IDS)[number]

export type Request = { who: ResidentId; goodId: GoodId; units: number }

/** What the people ask for, one thing at a time, in this order. */
export const REQUESTS: readonly Request[] = [
  { who: 'ilse', goodId: 'fish', units: 25 },
  { who: 'beatris', goodId: 'cloth', units: 12 },
  { who: 'yusuf', goodId: 'oliveOil', units: 12 },
  { who: 'tome', goodId: 'wine', units: 20 },
  { who: 'ilse', goodId: 'sugar', units: 10 },
]

/** Goods the village market buys, and how much of each before it has enough. */
export const MARKET_ROOM = {
  salt: 15,
  fish: 15,
  cloth: 10,
  wine: 10,
  sugar: 6,
  oliveOil: 8,
} as const satisfies Partial<Record<GoodId, number>>

export type MarketGoodId = keyof typeof MARKET_ROOM

export const MARKET_GOOD_IDS = Object.keys(MARKET_ROOM) as MarketGoodId[]

/** Days in which the village uses up a full stall. */
export const MARKET_DAYS = 30

/** Dried fish the village sells: a unit a day, up to this much, at this share of the usual price. */
export const CATCH_ROOM = 30
export const CATCH_PRICE_SHARE = 0.75

/** Sailors who sign on in the village tavern at one time, and the days until others are willing. */
export const TAVERN_SAILORS = 6
export const TAVERN_SAILORS_DAYS = 10

/** Wood that mends a whole hull, for each place in her hold. */
export const HULL_WOOD_SHARE = 0.25

/** A strange boat comes out of the fog this many days after the founding. */
export const BOAT_DAY = 30

/** What the captain does with the fishermen in it. */
export const BOAT_CHOICES = ['stay', 'oath', 'silver'] as const

export type BoatChoice = (typeof BOAT_CHOICES)[number]

export const BOAT_CREW = 5

/** Fish the freed fishermen leave behind, and the price of their silence. */
export const BOAT_FISH = 20
export const BOAT_SILVER = 200
