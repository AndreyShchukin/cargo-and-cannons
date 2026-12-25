import { SHIP_TYPES } from '../data/ships.ts'
import { GOODS } from '../data/goods.ts'
import {
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
  type TownBuildingId,
  type VillageBuildingId,
} from '../data/island.ts'
import { TOWN_PEOPLE, TOWN_REQUESTS } from '../data/town.ts'
import {
  BOAT_DAY,
  CATCH_PRICE_SHARE,
  CATCH_ROOM,
  HULL_WOOD_SHARE,
  MARKET_DAYS,
  MARKET_GOOD_IDS,
  MARKET_ROOM,
  REQUEST_PAUSE_DAYS,
  REQUESTS,
  REQUESTS_FOR_TOWN,
  TAVERN_SAILORS,
  TAVERN_SAILORS_DAYS,
  TOWN_NAME_LENGTH,
  VILLAGE_PEOPLE,
  type BoatChoice,
  type MarketGoodId,
  type Request,
} from '../data/village.ts'
import { workDay, type Site } from './island.ts'
import { advanceSecrecy, createSecrecy, type Secrecy } from './secrecy.ts'
import { advanceRaiders, isWorkHalted, NO_RAIDERS, type Raiders } from './raiders.ts'
import type { OwnedShip } from './shipyard.ts'

/** What the village gains when it becomes a small town. */
export type Town = {
  foundedOn: number
  sites: Record<TownBuildingId, Site>
  /** How well the town is hidden; missing in towns from before it mattered, until their next day. */
  secrecy?: Secrecy
  /** People who found the way themselves since the captain was last ashore. */
  newcomers?: number
  /** Kruk's pirates, once they are heard of. */
  raiders?: Raiders
}

export type Village = {
  /** The town's name, given by the player. */
  name: string
  foundedOn: number
  people: number
  sites: Record<VillageBuildingId, Site>
  /** Days on which requests were met, in the order they were asked. */
  requests: readonly number[]
  /** Groups of settlers already taken aboard, so that none is met twice. */
  met: readonly string[]
  /** What lies on the market's stalls, by what was sold there. */
  stalls: Partial<Record<MarketGoodId, number>>
  /** Dried fish for sale. */
  catch: number
  /** The last men hired in the tavern, and when. */
  hired?: { day: number; sailors: number }
  /** What was done with the strangers from the fog. */
  boat?: { day: number; choice: BoatChoice }
  /** The village has grown into a small town. */
  town?: Town
}

/** The name as it will be kept: trimmed, single-spaced, not too long. */
export const tidyName = (name: string): string =>
  name.replace(/\s+/g, ' ').trim().slice(0, TOWN_NAME_LENGTH).trim()

export const createVillage = (name: string, day: number, people: number): Village => ({
  name,
  foundedOn: day,
  people,
  sites: {
    market: { given: {} },
    tavern: { given: {} },
    workshop: { given: {} },
  },
  requests: [],
  met: [],
  stalls: {},
  catch: 0,
})

export const createTown = (day: number, boat?: BoatChoice): Town => ({
  foundedOn: day,
  secrecy: createSecrecy(boat),
  sites: { hospital: { given: {} }, shipyard: { given: {} }, lighthouse: { given: {} } },
})

/** How well the town is hidden today; undefined before there is one. */
export const secrecyOf = ({ town, boat }: Village): Secrecy | undefined =>
  town && (town.secrecy ?? createSecrecy(boat?.choice))

export const withSecrecy = (village: Village, secrecy: Secrecy): Village =>
  village.town ? { ...village, town: { ...village.town, secrecy } } : village

export const raidersOf = ({ town }: Village): Raiders | undefined =>
  town && (town.raiders ?? NO_RAIDERS)

export const withRaiders = (village: Village, raiders: Raiders): Village =>
  village.town ? { ...village, town: { ...village.town, raiders } } : village

const buildTown = (town: Town, day: number): Town => {
  const { hospital, shipyard, lighthouse } = town.sites
  return {
    ...town,
    sites: {
      hospital: workDay(hospital, day),
      shipyard: workDay(shipyard, day),
      lighthouse: workDay(lighthouse, day),
    },
  }
}

/** A foreign merchant buys this share of what lies on the stalls. */
const MERCHANT_BUYS = 0.5

/** The secret's day: who saw the island, who came to trade and who came to stay. */
const hideTown = (village: Village, day: number, isFed: boolean, isSighted: boolean): Village => {
  const { town } = village
  const secrecy = secrecyOf(village)
  if (!town || !secrecy) return village
  const today = advanceSecrecy(secrecy, { day, foundedOn: town.foundedOn, isSighted })
  // Nobody stays where there is no bread.
  const came = isFed ? Math.min(today.newcomers, homesFree(village)) : 0
  const newcomers = (town.newcomers ?? 0) + came
  const isTrading = today.secrecy.merchant?.cameOn === day
  return {
    ...village,
    people: village.people + came,
    ...(isTrading && {
      stalls: Object.fromEntries(
        Object.entries(village.stalls).map(([goodId, units]) => [goodId, units * MERCHANT_BUYS]),
      ),
    }),
    town: { ...town, secrecy: today.secrecy, ...(newcomers > 0 && { newcomers }) },
  }
}

/** A day in the village: the fed build, the stalls empty, the boats bring fish. */
export const advanceVillage = (
  village: Village,
  day: number,
  isFed: boolean,
  isSighted = false,
): Village => meetRaiders(hideTown(workVillage(village, day, isFed), day, isFed, isSighted), day)

const meetRaiders = (village: Village, day: number): Village => {
  const { town } = village
  const secrecy = secrecyOf(village)
  if (!town || !secrecy) return village
  const raiders = raidersOf(village) ?? NO_RAIDERS
  const next = advanceRaiders(raiders, { day, foundedOn: town.foundedOn, secrecy })
  return next === raiders ? village : withRaiders(village, next)
}

const workVillage = (village: Village, day: number, isFed: boolean): Village => {
  const { market, tavern, workshop } = village.sites
  const sites = isFed
    ? {
        market: workDay(market, day),
        tavern: workDay(tavern, day),
        workshop: workDay(workshop, day),
      }
    : village.sites
  const town =
    village.town &&
    (isFed && !isWorkHalted(village.town.raiders ?? NO_RAIDERS, day)
      ? buildTown(village.town, day)
      : village.town)
  const grown = { ...village, sites, ...(town && { town }) }
  if (market.builtOn === undefined) return grown
  const stalls = Object.fromEntries(
    MARKET_GOOD_IDS.map((goodId) => [
      goodId,
      Math.max(0, (village.stalls[goodId] ?? 0) - MARKET_ROOM[goodId] / MARKET_DAYS),
    ]),
  )
  return {
    ...grown,
    stalls,
    catch: Math.max(village.catch, Math.min(CATCH_ROOM, village.catch + 1)),
  }
}

/** Units of a good the market will still take. */
export const stallRoom = (village: Village, goodId: MarketGoodId): number =>
  Math.floor(MARKET_ROOM[goodId] - (village.stalls[goodId] ?? 0))

/** The village pays the usual price of the world, never a high one. */
export const villagePrice = (goodId: MarketGoodId): number => GOODS[goodId].basePrice

export const CATCH_PRICE = Math.round(GOODS.fish.basePrice * CATCH_PRICE_SHARE)

/** All the people will ask for, in order: a small town goes on where the village stopped. */
export const requestsOf = (village: Village): readonly Request[] =>
  village.town ? [...REQUESTS, ...TOWN_REQUESTS] : REQUESTS

/** What the people ask for today, if anything. */
export const requestNow = (village: Village, day: number): Request | undefined => {
  const last = village.requests.at(-1)
  return last !== undefined && day < last + REQUEST_PAUSE_DAYS
    ? undefined
    : requestsOf(village)[village.requests.length]
}

/** Sailors willing to sign on in the village tavern. */
export const villageSailors = (village: Village, day: number): number => {
  const { hired } = village
  return hired && day < hired.day + TAVERN_SAILORS_DAYS
    ? TAVERN_SAILORS - hired.sailors
    : TAVERN_SAILORS
}

/** Wood it takes to mend so many points of this ship's hull. */
export const woodForHull = ({ type }: OwnedShip, points: number): number => {
  const { hull, hold } = SHIP_TYPES[type]
  return Math.ceil((points / hull) * hold * HULL_WOOD_SHARE)
}

/** Whether the strangers' boat lies at the quay, waiting for the captain's word. */
export const isBoatWaiting = (village: Village, day: number): boolean =>
  !village.boat && day >= village.foundedOn + BOAT_DAY

/** People the place has homes for in its present age. */
export const homesOf = (village: Village): number => (village.town ? TOWN_PEOPLE : VILLAGE_PEOPLE)

/** People there is still room for. */
export const homesFree = (village: Village): number =>
  Math.max(0, homesOf(village) - village.people)

export type TownGoal = {
  id: 'buildings' | 'people' | 'requests'
  have: number
  need: number
}

/** What the small town must have before it can become a port. */
const portGoals = (village: Village, { sites }: Town): TownGoal[] => [
  {
    id: 'buildings',
    have: TOWN_BUILDING_IDS.filter((id) => sites[id].builtOn !== undefined).length,
    need: TOWN_BUILDING_IDS.length,
  },
  { id: 'people', have: village.people, need: TOWN_PEOPLE },
]

/** What the place needs before its next age, whichever that is. */
export const goalsOf = (village: Village): TownGoal[] =>
  village.town ? portGoals(village, village.town) : townGoals(village)

/** What the village must have before it can become a small town. */
export const townGoals = (village: Village): TownGoal[] => [
  {
    id: 'buildings',
    have: VILLAGE_BUILDING_IDS.filter((id) => village.sites[id].builtOn !== undefined).length,
    need: VILLAGE_BUILDING_IDS.length,
  },
  { id: 'people', have: village.people, need: VILLAGE_PEOPLE },
  {
    id: 'requests',
    have: Math.min(village.requests.length, REQUESTS_FOR_TOWN),
    need: REQUESTS_FOR_TOWN,
  },
]

export const goalsMet = (village: Village): number =>
  goalsOf(village).filter(({ have, need }) => have >= need).length

/** Everything the next age asks for is there. */
export const areGoalsMet = (village: Village): boolean =>
  goalsMet(village) === goalsOf(village).length
