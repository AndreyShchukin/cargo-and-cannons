import { SHIP_TYPES } from '../data/ships.ts'
import { GOODS } from '../data/goods.ts'
import { VILLAGE_BUILDING_IDS, type VillageBuildingId } from '../data/island.ts'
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
import type { OwnedShip } from './shipyard.ts'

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

/** A day in the village: the fed build, the stalls empty, the boats bring fish. */
export const advanceVillage = (village: Village, day: number, isFed: boolean): Village => {
  const { market, tavern, workshop } = village.sites
  const sites = isFed
    ? {
        market: workDay(market, day),
        tavern: workDay(tavern, day),
        workshop: workDay(workshop, day),
      }
    : village.sites
  if (market.builtOn === undefined) return { ...village, sites }
  const stalls = Object.fromEntries(
    MARKET_GOOD_IDS.map((goodId) => [
      goodId,
      Math.max(0, (village.stalls[goodId] ?? 0) - MARKET_ROOM[goodId] / MARKET_DAYS),
    ]),
  )
  return {
    ...village,
    sites,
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

/** What the people ask for today, if anything. */
export const requestNow = (village: Village, day: number): Request | undefined => {
  const last = village.requests.at(-1)
  return last !== undefined && day < last + REQUEST_PAUSE_DAYS
    ? undefined
    : REQUESTS[village.requests.length]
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

/** People there is still room for. */
export const homesFree = (village: Village): number => Math.max(0, VILLAGE_PEOPLE - village.people)

export type TownGoal = {
  id: 'buildings' | 'people' | 'requests'
  have: number
  need: number
}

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
  townGoals(village).filter(({ have, need }) => have >= need).length
