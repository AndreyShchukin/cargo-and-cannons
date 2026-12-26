import { COUNCIL_REQUESTS, GOVERNOR_LEAVERS, type EndingId } from '../data/endings.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { GOODS } from '../data/goods.ts'
import {
  COIN_LOSS,
  FLAG_LOSS,
  FREE_CITY_PEOPLE,
  MINT_MOORING_FEE,
  type CrownId,
} from '../data/freeCity.ts'
import { FREE_PORT_PEOPLE, MOORING_FEE } from '../data/freePort.ts'
import {
  CITY_BUILDING_IDS,
  FREE_PORT_BUILDING_IDS,
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
  type CityBuildingId,
  type FreePortBuildingId,
  type TownBuildingId,
  type VillageBuildingId,
} from '../data/island.ts'
import { BELL_WARNING_DAYS, type QuarterPlaceId } from '../data/oldQuarter.ts'
import { RAID_WARNING_DAYS } from '../data/raiders.ts'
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
import type { BellNight, NightHeld } from './bellNight.ts'
import { advanceEnding, type Ending } from './endings.ts'
import { workDay, type Site } from './island.ts'
import { createOldQuarter, workQuarter, type OldQuarter } from './oldQuarter.ts'
import {
  advanceSaldana,
  createSaldana,
  withClue,
  withSpy,
  withSpyGone,
  type Saldana,
  type Trace,
} from './saldana.ts'
import {
  advanceSecrecy,
  createSecrecy,
  merchantsOf,
  settledSecrecy,
  withChange,
  type Secrecy,
  type Witness,
} from './secrecy.ts'
import { advanceRaiders, isWorkHalted, NO_RAIDERS, withoutKruk, type Raiders } from './raiders.ts'
import type { OwnedShip } from './shipyard.ts'

/** A letter of the council's to a crown: written in the town hall, then sealed at that crown's port. */
export type CrownLetter = { writtenOn: number; sealedOn?: number }

/** What the port gains when it becomes a free city. */
export type FreeCity = {
  foundedOn: number
  sites: Record<CityBuildingId, Site>
  letters: Partial<Record<CrownId, CrownLetter>>
  /** The bell was struck and the squadron lies off the harbour. */
  night?: BellNight
  /** Days on which the squadron broke in and the council's houses burnt. */
  lostOn?: readonly number[]
  /** The city met the squadron and saw the dawn. */
  held?: NightHeld
  /** The flag raised on the tower for good, and what became of the city under it. */
  ending?: Ending
}

/** What the small town gains when it becomes a port. */
export type FreePort = {
  foundedOn: number
  sites: Record<FreePortBuildingId, Site>
  /** Mooring fees the foreign merchants paid since the captain was last ashore. */
  dues?: number
  /** Don Enrique's search; missing in ports from before it, until their next day. */
  saldana?: Saldana
  /** The first town's houses; missing until the captain does something there. */
  quarter?: OldQuarter
  /** The port has grown into a free city. */
  city?: FreeCity
}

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
  /** The small town has grown into a port. */
  port?: FreePort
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

export const createFreePort = (day: number): FreePort => ({
  foundedOn: day,
  sites: { school: { given: {} }, bank: { given: {} }, fort: { given: {} } },
  saldana: createSaldana(day),
})

export const createFreeCity = (day: number): FreeCity => ({
  foundedOn: day,
  sites: { hall: { given: {} }, mint: { given: {} }, guardship: { given: {} } },
  letters: {},
})

/** The free city; undefined before the port has become one. */
export const cityOf = ({ town }: Village): FreeCity | undefined => town?.port?.city

export const withCity = (village: Village, city: FreeCity): Village =>
  village.town?.port
    ? { ...village, town: { ...village.town, port: { ...village.town.port, city } } }
    : village

/** The night is over and the city stands. */
export const withDawn = (village: Village, held: NightHeld): Village => {
  const city = cityOf(village)
  if (!city) return village
  const { night: _over, ...rest } = city
  return withCity(village, { ...rest, held })
}

/** How the city's story ended; undefined while it goes on. */
export const endingOf = (village: Village): Ending | undefined => cityOf(village)?.ending

export const withEnding = (village: Village, ending: Ending): Village => {
  const city = cityOf(village)
  return city ? withCity(village, { ...city, ending }) : village
}

/** The end of the story: the secret, the pirates and the people as they will be from now on. */
export const settleCity = (village: Village, kind: EndingId, day: number): Village => {
  const city = cityOf(village)
  const secrecy = secrecyOf(village)
  const raiders = raidersOf(village)
  if (!city || !secrecy || !raiders || city.ending) return village
  const { night: _over, ...rest } = city
  const isKrukGone = kind === 'governor' || kind === 'ghost'
  const settled = withSecrecy(
    withCity(village, { ...rest, ending: { kind, day } }),
    settledSecrecy(secrecy, kind, day),
  )
  return {
    ...(isKrukGone ? withRaiders(settled, withoutKruk(raiders, day)) : settled),
    people: village.people - (kind === 'governor' ? GOVERNOR_LEAVERS : 0),
  }
}

/** Whether the city's flag flies over the town hall, and at the captain's masthead. */
export const hasCityFlag = (village: Village): boolean => {
  const city = cityOf(village)
  if (city?.ending) return city.ending.kind === 'free'
  return city?.sites.hall.builtOn !== undefined
}

/** What a foreign merchant pays for the berth: more, once the city strikes its own coin. */
export const mooringFee = (village: Village): number =>
  cityOf(village)?.sites.mint.builtOn === undefined ? MOORING_FEE : MINT_MOORING_FEE

/** How well the town is hidden today; undefined before there is one. */
export const secrecyOf = ({ town, boat }: Village): Secrecy | undefined =>
  town && (town.secrecy ?? createSecrecy(boat?.choice))

export const withSecrecy = (village: Village, secrecy: Secrecy): Village =>
  village.town ? { ...village, town: { ...village.town, secrecy } } : village

export const raidersOf = ({ town }: Village): Raiders | undefined =>
  town && (town.raiders ?? NO_RAIDERS)

export const withRaiders = (village: Village, raiders: Raiders): Village =>
  village.town ? { ...village, town: { ...village.town, raiders } } : village

/** Don Enrique's search; undefined before there is a port to look for. */
export const saldanaOf = ({ town }: Village): Saldana | undefined =>
  town?.port && (town.port.saldana ?? createSaldana(town.port.foundedOn))

export const withSaldana = (village: Village, saldana: Saldana): Village =>
  village.town?.port
    ? { ...village, town: { ...village.town, port: { ...village.town.port, saldana } } }
    : village

/** The first town on the slope; undefined before there is a port under it. */
export const quarterOf = ({ town }: Village): OldQuarter | undefined =>
  town?.port && (town.port.quarter ?? createOldQuarter())

export const withQuarter = (village: Village, quarter: OldQuarter): Village =>
  village.town?.port
    ? { ...village, town: { ...village.town, port: { ...village.town.port, quarter } } }
    : village

/** Whether what lay in one of the first town's houses serves the people again. */
export const hasFind = ({ town }: Village, place: QuarterPlaceId): boolean =>
  town?.port?.quarter?.finds[place] !== undefined

/** How long before a raid the town hears of it. */
export const raidWarningOf = (village: Village): number =>
  hasFind(village, 'belfry') ? BELL_WARNING_DAYS : RAID_WARNING_DAYS

/** Something the captain did in a port, for don Enrique's men to hear of. */
export const withClueLeft = (village: Village, clue: Trace): Village => {
  const saldana = saldanaOf(village)
  return saldana ? withSaldana(village, withClue(saldana, clue)) : village
}

const buildCity = (city: FreeCity, day: number): FreeCity => {
  const { hall, mint, guardship } = city.sites
  return {
    ...city,
    sites: {
      hall: workDay(hall, day),
      mint: workDay(mint, day),
      guardship: workDay(guardship, day),
    },
  }
}

const buildPort = (port: FreePort, day: number): FreePort => {
  const { school, bank, fort } = port.sites
  return {
    ...port,
    ...(port.quarter && { quarter: workQuarter(port.quarter, day) }),
    ...(port.city && { city: buildCity(port.city, day) }),
    sites: {
      school: workDay(school, day),
      bank: workDay(bank, day),
      fort: workDay(fort, day),
    },
  }
}

const buildTown = (town: Town, day: number): Town => {
  const { port } = town
  const { hospital, shipyard, lighthouse } = town.sites
  return {
    ...town,
    ...(port && { port: buildPort(port, day) }),
    sites: {
      hospital: workDay(hospital, day),
      shipyard: workDay(shipyard, day),
      lighthouse: workDay(lighthouse, day),
    },
  }
}

/** A foreign merchant buys this share of what lies on the stalls. */
const MERCHANT_BUYS = 0.5

/** The day the flag goes up or the first coin is struck, the secret suffers for it. */
const showColours = (village: Village, secrecy: Secrecy, day: number): Secrecy => {
  const { hall, mint } = cityOf(village)?.sites ?? {}
  const flown =
    hall?.builtOn === day ? withChange(secrecy, { day, reason: 'flag', change: -FLAG_LOSS }) : secrecy
  return mint?.builtOn === day
    ? withChange(flown, { day, reason: 'coin', change: -COIN_LOSS })
    : flown
}

/** The secret's day: who saw the island, who came to trade and who came to stay. */
const hideTown = (
  village: Village,
  day: number,
  isFed: boolean,
  witness: Witness | undefined,
): Village => {
  const { town } = village
  const secrecy = secrecyOf(village)
  if (!town || !secrecy) return village
  const { port } = town
  const today = advanceSecrecy(showColours(village, secrecy, day), {
    day,
    foundedOn: town.foundedOn,
    witness,
    isPort: port !== undefined,
    isCity: port?.city !== undefined,
    ending: port?.city?.ending?.kind,
  })
  // Nobody stays where there is no bread.
  const came = isFed ? Math.min(today.newcomers, homesFree(village)) : 0
  const newcomers = (town.newcomers ?? 0) + came
  const isTrading = merchantsOf(today.secrecy).some(({ merchant }) => merchant.cameOn === day)
  return {
    ...village,
    people: village.people + came,
    ...(isTrading && {
      stalls: Object.fromEntries(
        Object.entries(village.stalls).map(([goodId, units]) => [goodId, units * MERCHANT_BUYS]),
      ),
    }),
    town: {
      ...town,
      secrecy: today.secrecy,
      ...(newcomers > 0 && { newcomers }),
      ...(port && isTrading && { port: { ...port, dues: (port.dues ?? 0) + mooringFee(village) } }),
    },
  }
}

/** A day in the village: the fed build, the stalls empty, the boats bring fish. */
export const advanceVillage = (
  village: Village,
  day: number,
  isFed: boolean,
  witness?: Witness,
): Village =>
  payDay(
    searchDay(
      meetRaiders(hideTown(workVillage(village, day, isFed), day, isFed, witness), day),
      secrecyOf(village),
      day,
    ),
    day,
  )

/** After the end of its story the city still pays the captain, month by month. */
const payDay = (village: Village, day: number): Village => {
  const ending = endingOf(village)
  const paid = ending && advanceEnding(ending, day)
  return paid && paid !== ending ? withEnding(village, paid) : village
}

/** Don Enrique's day: his spy comes or goes, and the map gains a pin if there is one to put in. */
const searchDay = (village: Village, before: Secrecy | undefined, day: number): Village => {
  const now = secrecyOf(village)
  // Once the city's story has ended there is nothing left for him to look for.
  if (!village.town?.port || !before || !now || endingOf(village)) return village
  const saldana = withSpy(village.town.port.saldana ?? createSaldana(day), now, day)
  const secrecy = withSpyGone(saldana, before, now, day)
  return withSaldana(withSecrecy(village, secrecy), advanceSaldana(saldana, secrecy, day))
}

const meetRaiders = (village: Village, day: number): Village => {
  const { town } = village
  const secrecy = secrecyOf(village)
  const ending = endingOf(village)?.kind
  if (!town || !secrecy || ending === 'governor' || ending === 'ghost') return village
  const raiders = raidersOf(village) ?? NO_RAIDERS
  const next = advanceRaiders(raiders, {
    day,
    foundedOn: town.foundedOn,
    secrecy,
    warning: raidWarningOf(village),
  })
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

/** The request with this number: the council of a free city never runs out of them. */
export const requestAt = (village: Village, index: number): Request | undefined => {
  const ending = endingOf(village)?.kind
  const asked = requestsOf(village)
  // Those who used to ask have left with the council.
  if (ending === 'governor') return undefined
  if (index < asked.length || ending !== 'free') return asked[index]
  return COUNCIL_REQUESTS[(index - asked.length) % COUNCIL_REQUESTS.length]
}

/** What the people ask for today, if anything. */
export const requestNow = (village: Village, day: number): Request | undefined => {
  const last = village.requests.at(-1)
  return last !== undefined && day < last + REQUEST_PAUSE_DAYS
    ? undefined
    : requestAt(village, village.requests.length)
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
export const homesOf = ({ town }: Village): number => {
  if (town?.port?.city?.ending?.kind === 'governor') return FREE_CITY_PEOPLE - GOVERNOR_LEAVERS
  if (town?.port) return town.port.city ? FREE_CITY_PEOPLE : FREE_PORT_PEOPLE
  return town ? TOWN_PEOPLE : VILLAGE_PEOPLE
}

/** People there is still room for. */
export const homesFree = (village: Village): number =>
  Math.max(0, homesOf(village) - village.people)

export type TownGoal = {
  id: 'buildings' | 'people' | 'requests'
  have: number
  need: number
}

/** What the free city must have before its bell can be struck. */
const bellGoals = (village: Village, { sites }: FreeCity): TownGoal[] => [
  {
    id: 'buildings',
    have: CITY_BUILDING_IDS.filter((id) => sites[id].builtOn !== undefined).length,
    need: CITY_BUILDING_IDS.length,
  },
  { id: 'people', have: village.people, need: FREE_CITY_PEOPLE },
]

/** What the port must have before it can become a free town. */
const freeTownGoals = (village: Village, { sites }: FreePort): TownGoal[] => [
  {
    id: 'buildings',
    have: FREE_PORT_BUILDING_IDS.filter((id) => sites[id].builtOn !== undefined).length,
    need: FREE_PORT_BUILDING_IDS.length,
  },
  { id: 'people', have: village.people, need: FREE_PORT_PEOPLE },
]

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
export const goalsOf = (village: Village): TownGoal[] => {
  const { town } = village
  if (town?.port?.city) return bellGoals(village, town.port.city)
  if (town?.port) return freeTownGoals(village, town.port)
  return town ? portGoals(village, town) : townGoals(village)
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
  goalsOf(village).filter(({ have, need }) => have >= need).length

/** Everything the next age asks for is there. */
export const areGoalsMet = (village: Village): boolean =>
  goalsMet(village) === goalsOf(village).length
