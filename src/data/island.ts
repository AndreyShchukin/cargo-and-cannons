import type { GoodId } from './goods.ts'
import type { GeoPoint } from './map.ts'

/** The free town on an island no chart shows: where it lies, what its people need and what they can build. */

/** St Brendan's Island, west of the Canaries, where the old charts put it. */
export const ISLAND_POSITION: GeoPoint = { lat: 31, lon: -20.5 }

/** The boats can land from this close, in miles. */
export const ISLAND_LANDING_RANGE = 30

export const CAMP_PEOPLE = 40

/** Grain the whole camp eats in a day: a unit in the hold is a day of bread. */
export const CAMP_DAILY_GRAIN = 1

/** With gardens of their own the people eat this share of it. */
export const GARDEN_GRAIN_SHARE = 0.5

/** Flour left in the camp when the captain first comes back. */
export const CAMP_FIRST_GRAIN = 20

/** Most grain the camp can keep: under sailcloth, and under the roof of the storehouse. */
export const CAMP_GRAIN_ROOM = 30
export const STOREHOUSE_GRAIN_ROOM = 60

/** The first winter, in days from the first landing. */
export const FIRST_WINTER_DAYS = 90

/** A letter comes to port once this much of the winter has gone. */
export const WINTER_LETTER_DAY = 25

/** Winter counts as a good one with no more hungry days than this. */
export const GOOD_WINTER_HUNGRY_DAYS = 10

/** Sound planks in the wreck on the beach, taken once. */
export const WRECK_WOOD = 30

/** Experience for coming back at all, for each building raised, and for the winter. */
export const LANDING_XP = 100
export const BUILDING_XP = 100
export const WINTER_XP = { good: 300, hungry: 150 } as const

export type Need = { goodId: GoodId; units: number }

/** What the camp raises to become a village. */
export const BUILDING_IDS = ['well', 'store', 'garden'] as const

export type CampBuildingId = (typeof BUILDING_IDS)[number]

/** What the village raises to become a small town. */
export const VILLAGE_BUILDING_IDS = ['market', 'tavern', 'workshop'] as const

export type VillageBuildingId = (typeof VILLAGE_BUILDING_IDS)[number]

/** What the small town raises to become a port. */
export const TOWN_BUILDING_IDS = ['hospital', 'shipyard', 'lighthouse'] as const

export type TownBuildingId = (typeof TOWN_BUILDING_IDS)[number]

/** What the port raises to become a free town. */
export const FREE_PORT_BUILDING_IDS = ['school', 'bank', 'fort'] as const

export type FreePortBuildingId = (typeof FREE_PORT_BUILDING_IDS)[number]

/** What the free city's council asks for before its bell may call the crowns. */
export const CITY_BUILDING_IDS = ['hall', 'mint', 'guardship'] as const

export type CityBuildingId = (typeof CITY_BUILDING_IDS)[number]

export type BuildingId =
  | CampBuildingId
  | VillageBuildingId
  | TownBuildingId
  | FreePortBuildingId
  | CityBuildingId

export type BuildingSpec = {
  name: string
  /** Goods to bring before the work starts. */
  needs: readonly Need[]
  /** Days of work once everything is there; hungry days don't count. */
  days: number
}

export const BUILDINGS = {
  well: { name: 'Криниця', needs: [{ goodId: 'wood', units: 20 }], days: 6 },
  store: { name: 'Склад', needs: [{ goodId: 'wood', units: 40 }], days: 10 },
  garden: {
    name: 'Городи',
    needs: [
      { goodId: 'wood', units: 15 },
      { goodId: 'grain', units: 15 },
    ],
    days: 14,
  },
  market: {
    name: 'Ринок',
    needs: [
      { goodId: 'wood', units: 50 },
      { goodId: 'salt', units: 20 },
    ],
    days: 12,
  },
  tavern: {
    name: 'Таверна',
    needs: [
      { goodId: 'wood', units: 60 },
      { goodId: 'cloth', units: 10 },
    ],
    days: 14,
  },
  workshop: {
    name: 'Майстерня',
    needs: [
      { goodId: 'wood', units: 70 },
      { goodId: 'cloth', units: 15 },
    ],
    days: 16,
  },
  hospital: {
    name: 'Лікарня',
    needs: [
      { goodId: 'wood', units: 60 },
      { goodId: 'glass', units: 10 },
      { goodId: 'brandy', units: 15 },
    ],
    days: 16,
  },
  shipyard: {
    name: 'Верф',
    needs: [
      { goodId: 'wood', units: 120 },
      { goodId: 'cloth', units: 30 },
    ],
    days: 20,
  },
  lighthouse: {
    name: 'Маяк',
    needs: [
      { goodId: 'wood', units: 80 },
      { goodId: 'glass', units: 20 },
      { goodId: 'oliveOil', units: 10 },
    ],
    days: 18,
  },
  school: {
    name: 'Школа',
    needs: [
      { goodId: 'wood', units: 90 },
      { goodId: 'glass', units: 12 },
      { goodId: 'calico', units: 15 },
    ],
    days: 20,
  },
  bank: {
    name: 'Банк',
    needs: [
      { goodId: 'wood', units: 100 },
      { goodId: 'silver', units: 25 },
      { goodId: 'cloth', units: 20 },
    ],
    days: 24,
  },
  fort: {
    name: 'Форт',
    needs: [
      { goodId: 'wood', units: 200 },
      { goodId: 'silver', units: 15 },
      { goodId: 'brandy', units: 30 },
    ],
    days: 30,
  },
  hall: {
    name: 'Ратуша',
    needs: [
      { goodId: 'wood', units: 300 },
      { goodId: 'glass', units: 40 },
      { goodId: 'cloth', units: 60 },
    ],
    days: 36,
  },
  mint: {
    name: 'Монетний двір',
    needs: [
      { goodId: 'wood', units: 150 },
      { goodId: 'silver', units: 60 },
    ],
    days: 30,
  },
  /** Not a house but a ship: Tomé's, after the first town's draughts. */
  guardship: {
    name: 'Корабель Томе',
    needs: [
      { goodId: 'wood', units: 350 },
      { goodId: 'cloth', units: 80 },
      { goodId: 'brandy', units: 40 },
    ],
    days: 45,
  },
} as const satisfies Record<BuildingId, BuildingSpec>

/** The five ages of the town, in order; the camp is the first. */
export const EPOCHS = ['Табір', 'Село', 'Містечко', 'Порт', 'Вільне місто'] as const
