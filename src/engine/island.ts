import type { EndingId } from '../data/endings.ts'
import { FREE_CITY_GRAIN_ROOM, FREE_CITY_GRAIN_SHARE, type CrownId } from '../data/freeCity.ts'
import { FORT_RAID_SHARE, FREE_PORT_GRAIN_ROOM, FREE_PORT_GRAIN_SHARE } from '../data/freePort.ts'
import type { GoodId } from '../data/goods.ts'
import {
  FALL_GOODS_SHARE,
  FALL_GRAIN_SHARE,
  FALL_PEOPLE,
  type NightWay,
} from '../data/bellNight.ts'
import {
  BUILDING_IDS,
  BUILDINGS,
  CAMP_DAILY_GRAIN,
  CAMP_FIRST_GRAIN,
  CAMP_GRAIN_ROOM,
  CAMP_PEOPLE,
  CITY_BUILDING_IDS,
  FIRST_WINTER_DAYS,
  FREE_PORT_BUILDING_IDS,
  GARDEN_GRAIN_SHARE,
  GOOD_WINTER_HUNGRY_DAYS,
  ISLAND_LANDING_RANGE,
  ISLAND_POSITION,
  STOREHOUSE_GRAIN_ROOM,
  TOWN_BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
  WINTER_LETTER_DAY,
  type BuildingId,
  type BuildingSpec,
  type CampBuildingId,
  type CityBuildingId,
  type FreePortBuildingId,
  type Need,
  type TownBuildingId,
  type VillageBuildingId,
} from '../data/island.ts'
import type { GeoPoint } from '../data/map.ts'
import {
  JOURNAL_PAGE_IDS,
  OVEN_SAVING,
  QUARTER_PLACE_IDS,
  type JournalPageId,
  type QuarterPlaceId,
} from '../data/oldQuarter.ts'
import { TOWN_GRAIN_ROOM, TOWN_GRAIN_SHARE } from '../data/town.ts'
import { MARKET_GRAIN_ROOM, VILLAGE_GRAIN_SHARE, type BoatChoice } from '../data/village.ts'
import { RAID_SHARE } from '../data/raiders.ts'
import { isRaidDay, sacked, withRaid, type KrukAnswer } from './raiders.ts'
import { merchantsOf, type Lamp, type Witness } from './secrecy.ts'
import type { SaldanaAnswer } from '../data/saldana.ts'
import { distanceBetween } from './travel.ts'
import {
  advanceVillage,
  cityOf,
  hasFind,
  raidersOf,
  saldanaOf,
  withCity,
  withRaiders,
  type CrownLetter,
  type Village,
} from './village.ts'

/** One building's site: goods brought so far, then the days of work left, then the day it was done. */
export type Site = {
  given: Partial<Record<GoodId, number>>
  daysLeft?: number
  builtOn?: number
}

/** How the first winter ended: on which day, and after how many hungry days. */
export type Winter = { endedOn: number; hungryDays: number }

/**
 * The camp on the island. Nobody there ever dies and nothing is lost: without
 * grain the people live on fish and the work stands still.
 */
export type Island = {
  /** Day the captain first came back; until then the camp's time stands still. */
  landedOn?: number
  /** Day of the last landing: what happened since is news. */
  visitedOn?: number
  /** Grain in the camp. */
  grain: number
  /** Days without grain since the first landing. */
  hungryDays: number
  sites: Record<CampBuildingId, Site>
  /** The planks of the wreck have been taken. */
  wreckTaken?: true
  winter?: Winter
  /** The winter letter has been read. */
  letterRead?: true
  /** The letter that asks for a name has been read. */
  nameLetterRead?: true
  /** The letter that says the village has grown too small has been read. */
  townLetterRead?: true
  /** The letter that asks for a port has been read. */
  portLetterRead?: true
  /** The letter that asks what comes after a port has been read. */
  cityLetterRead?: true
  /** The camp has a name and is a village now. */
  village?: Village
}

export const createIsland = (): Island => ({
  grain: CAMP_FIRST_GRAIN,
  hungryDays: 0,
  sites: { well: { given: {} }, store: { given: {} }, garden: { given: {} } },
})

/** Whether boats can reach the island's beach from here. */
export const isOffIsland = (at: GeoPoint): boolean =>
  distanceBetween(at, ISLAND_POSITION) <= ISLAND_LANDING_RANGE

/** Whether a point is the island itself, where a course to it ends. */
export const isIslandPoint = ({ lat, lon }: GeoPoint): boolean =>
  lat === ISLAND_POSITION.lat && lon === ISLAND_POSITION.lon

const isCampBuilding = (id: BuildingId): id is CampBuildingId =>
  (BUILDING_IDS as readonly BuildingId[]).includes(id)

const isVillageSite = (id: BuildingId): id is VillageBuildingId =>
  (VILLAGE_BUILDING_IDS as readonly BuildingId[]).includes(id)

const isTownSite = (id: BuildingId): id is TownBuildingId =>
  (TOWN_BUILDING_IDS as readonly BuildingId[]).includes(id)

const isCitySite = (id: BuildingId): id is CityBuildingId =>
  (CITY_BUILDING_IDS as readonly BuildingId[]).includes(id)

const EMPTY_SITE: Site = { given: {} }

const laterSiteOf = (
  { village }: Island,
  id: VillageBuildingId | TownBuildingId | FreePortBuildingId | CityBuildingId,
): Site | undefined => {
  if (isVillageSite(id)) return village?.sites[id]
  if (isCitySite(id)) return village?.town?.port?.city?.sites[id]
  return isTownSite(id) ? village?.town?.sites[id] : village?.town?.port?.sites[id]
}

/** A building's site, in whichever age it belongs to; bare ground until that age comes. */
export const siteOf = (island: Island, id: BuildingId): Site =>
  isCampBuilding(id) ? island.sites[id] : (laterSiteOf(island, id) ?? EMPTY_SITE)

const withSite = (island: Island, id: BuildingId, site: Site): Island => {
  if (isCampBuilding(id)) return { ...island, sites: { ...island.sites, [id]: site } }
  const { village } = island
  if (!village) return island
  if (isVillageSite(id))
    return { ...island, village: { ...village, sites: { ...village.sites, [id]: site } } }
  const { town } = village
  if (!town) return island
  if (isTownSite(id)) {
    const sites = { ...town.sites, [id]: site }
    return { ...island, village: { ...village, town: { ...town, sites } } }
  }
  if (isCitySite(id)) {
    const city = cityOf(village)
    if (!city) return island
    return {
      ...island,
      village: withCity(village, { ...city, sites: { ...city.sites, [id]: site } }),
    }
  }
  if (!town.port) return island
  const port = { ...town.port, sites: { ...town.port.sites, [id]: site } }
  return { ...island, village: { ...village, town: { ...town, port } } }
}

const BUILDINGS_OF_AGE: readonly (readonly BuildingId[])[] = [
  BUILDING_IDS,
  VILLAGE_BUILDING_IDS,
  TOWN_BUILDING_IDS,
  FREE_PORT_BUILDING_IDS,
  CITY_BUILDING_IDS,
]

/** What can be built in the island's present age. */
export const buildingsNow = (island: Island): readonly BuildingId[] =>
  BUILDINGS_OF_AGE[ageOf(island)] ?? CITY_BUILDING_IDS

/** The island's present age, from 0: its place in `EPOCHS`. */
export const ageOf = ({ village }: Island): number => {
  if (village?.town?.port) return village.town.port.city ? 4 : 3
  return village?.town ? 2 : village ? 1 : 0
}

export const peopleOf = (island: Island): number => island.village?.people ?? CAMP_PEOPLE

export const isBuilt = (island: Island, id: BuildingId): boolean =>
  siteOf(island, id).builtOn !== undefined

export const builtCount = (island: Island): number =>
  BUILDING_IDS.filter((id) => isBuilt(island, id)).length

export const isCampComplete = (island: Island): boolean =>
  builtCount(island) === BUILDING_IDS.length

/** Most grain the camp can keep. */
export const grainRoom = (island: Island): number => {
  const { town } = island.village ?? {}
  if (town?.port) return town.port.city ? FREE_CITY_GRAIN_ROOM : FREE_PORT_GRAIN_ROOM
  if (town) return TOWN_GRAIN_ROOM
  if (isBuilt(island, 'market')) return MARKET_GRAIN_ROOM
  return isBuilt(island, 'store') ? STOREHOUSE_GRAIN_ROOM : CAMP_GRAIN_ROOM
}

/** The share of its bread the place cannot grow itself. */
const grainShare = (island: Island): number => {
  const { village } = island
  const { port } = village?.town ?? {}
  if (port) return port.city ? FREE_CITY_GRAIN_SHARE : FREE_PORT_GRAIN_SHARE
  if (village?.town) return TOWN_GRAIN_SHARE
  if (village) return VILLAGE_GRAIN_SHARE
  return isBuilt(island, 'garden') ? GARDEN_GRAIN_SHARE : 1
}

/** The first town's ovens, once they are lit again, bake more bread of the same flour. */
const ovenShare = ({ village }: Island): number =>
  village && hasFind(village, 'bakery') ? 1 - OVEN_SAVING : 1

export const dailyGrain = (island: Island): number =>
  ((CAMP_DAILY_GRAIN * peopleOf(island)) / CAMP_PEOPLE) * grainShare(island) * ovenShare(island)

/** Whole days the grain will last. */
export const grainDays = (island: Island): number => Math.floor(island.grain / dailyGrain(island))

/** Units of grain the camp can still take in. */
export const grainWanted = (island: Island): number =>
  Math.max(0, Math.ceil(grainRoom(island) - island.grain))

export const givenTo = (island: Island, id: BuildingId, goodId: GoodId): number =>
  siteOf(island, id).given[goodId] ?? 0

/** What the building still lacks before the work can start. */
export const lacking = (island: Island, id: BuildingId): Need[] =>
  (BUILDINGS[id] as BuildingSpec).needs
    .map(({ goodId, units }) => ({ goodId, units: units - givenTo(island, id, goodId) }))
    .filter(({ units }) => units > 0)

/** Puts goods on a building's site; the work starts when nothing more is lacking. */
export const giveToSite = (
  island: Island,
  id: BuildingId,
  goodId: GoodId,
  units: number,
): Island => {
  const given = {
    ...siteOf(island, id).given,
    [goodId]: givenTo(island, id, goodId) + units,
  }
  const next = withSite(island, id, { given })
  if (lacking(next, id).length > 0) return next
  return withSite(next, id, { given, daysLeft: BUILDINGS[id].days })
}

/** A day's work on a site, if there is work on it. */
export const workDay = (site: Site, day: number): Site => {
  if (site.daysLeft === undefined) return site
  if (site.daysLeft > 1) return { ...site, daysLeft: site.daysLeft - 1 }
  return { given: site.given, builtOn: day }
}

/** Winter's last day, once the captain has landed for the first time. */
export const winterEnd = (island: Island): number | undefined =>
  island.landedOn === undefined ? undefined : island.landedOn + FIRST_WINTER_DAYS

/** What lies on a building's site can be carried off; what is being built or stands cannot. */
const sackSite = (site: Site, share: number): { site: Site; taken: number } => {
  if (site.daysLeft !== undefined || site.builtOn !== undefined) return { site, taken: 0 }
  const lots = Object.entries(site.given).map(([goodId, units]) => ({
    goodId,
    ...sacked(units, share),
  }))
  return {
    site: { given: Object.fromEntries(lots.map(({ goodId, left }) => [goodId, left])) },
    taken: lots.reduce((sum, { taken }) => sum + taken, 0),
  }
}

/** What the pirates find on a whole age's building sites. */
const sackSites = <Id extends BuildingId>(
  sites: Record<Id, Site>,
  ids: readonly Id[],
  share: number,
): { sites: Record<Id, Site>; taken: number } => {
  const left = { ...sites }
  let taken = 0
  for (const id of ids) {
    const sack = sackSite(sites[id], share)
    left[id] = sack.site
    taken += sack.taken
  }
  return { sites: left, taken }
}

/** The share of everything a raid carries off: the fort's guns keep the pirates from the storehouses. */
export const raidShare = (island: Island): number =>
  isBuilt(island, 'fort') ? FORT_RAID_SHARE : RAID_SHARE

/** A raid: a share of the grain, the fish and the building goods is gone. The people hide in the hills. */
export const sackIsland = (island: Island, day: number): Island => {
  const { village } = island
  const raiders = village && raidersOf(village)
  if (!village?.town || !raiders) return island
  const share = raidShare(island)
  const grain = sacked(island.grain, share)
  const fish = sacked(village.catch, share)
  const { port } = village.town
  const yard = sackSites(village.town.sites, TOWN_BUILDING_IDS, share)
  const quay = port && sackSites(port.sites, FREE_PORT_BUILDING_IDS, share)
  const city = port?.city
  const square = city && sackSites(city.sites, CITY_BUILDING_IDS, share)
  const goods = fish.taken + yard.taken + (quay?.taken ?? 0) + (square?.taken ?? 0)
  const town = {
    ...village.town,
    sites: yard.sites,
    ...(port &&
      quay && {
        port: {
          ...port,
          sites: quay.sites,
          ...(city && square && { city: { ...city, sites: square.sites } }),
        },
      }),
  }
  return {
    ...island,
    grain: grain.left,
    village: withRaiders(
      { ...village, catch: fish.left, town },
      withRaid(raiders, { day, grain: grain.taken, goods }),
    ),
  }
}

/** A burnt house: the walls stand and half of what it took to build can be used again. */
const burntSite = (id: CityBuildingId, site: Site): Site => {
  if (site.builtOn === undefined) return site
  const { needs }: BuildingSpec = BUILDINGS[id]
  return {
    given: Object.fromEntries(
      needs.map(({ goodId, units }) => [goodId, Math.floor(units * FALL_GOODS_SHARE)]),
    ),
  }
}

/** The night is lost: the hall and the mint burn, half the bread is gone, some people leave. Nobody dies. */
export const burnCity = (island: Island, day: number): Island => {
  const { village } = island
  const city = village && cityOf(village)
  if (!village || !city) return island
  const { night: _over, ...rest } = city
  const { hall, mint } = city.sites
  return {
    ...island,
    grain: island.grain * FALL_GRAIN_SHARE,
    village: withCity(
      { ...village, people: Math.min(village.people, FALL_PEOPLE) },
      {
        ...rest,
        sites: { ...city.sites, hall: burntSite('hall', hall), mint: burntSite('mint', mint) },
        lostOn: [...(city.lostOn ?? []), day],
      },
    ),
  }
}

/** A day in the camp: the people eat, the fed ones build, and one day winter is over. */
export const advanceIsland = (
  island: Island,
  day: number,
  /** Set when someone saw the captain close to the island today. */
  witness?: Witness,
): Island => {
  const end = winterEnd(island)
  if (end === undefined) return island
  const isFed = island.grain >= dailyGrain(island)
  const { well, store, garden } = island.sites
  const fed: Island = isFed
    ? {
        ...island,
        grain: island.grain - dailyGrain(island),
        sites: {
          well: workDay(well, day),
          store: workDay(store, day),
          garden: workDay(garden, day),
        },
        ...(island.village && {
          village: advanceVillage(island.village, day, true, witness),
        }),
      }
    : {
        ...island,
        hungryDays: island.hungryDays + 1,
        ...(island.village && {
          village: advanceVillage(island.village, day, false, witness),
        }),
      }
  const raiders = fed.village && raidersOf(fed.village)
  const next = raiders && isRaidDay(raiders, day) ? sackIsland(fed, day) : fed
  if (next.winter || day < end) return next
  return { ...next, winter: { endedOn: day, hungryDays: next.hungryDays } }
}

export const isGoodWinter = ({ hungryDays }: Winter): boolean =>
  hungryDays <= GOOD_WINTER_HUNGRY_DAYS

/** Something the camp has to tell the captain, or a line of its journal. */
export type IslandEvent = { day: number } & (
  | { kind: 'landing' }
  | { kind: 'built'; building: BuildingId }
  | { kind: 'winter'; isGood: boolean }
  | { kind: 'founding'; name: string }
  | { kind: 'town'; name: string }
  | { kind: 'port'; name: string }
  | { kind: 'city'; name: string }
  /** A crown put its seal under the council's letter. */
  | { kind: 'seal'; crown: CrownId }
  /** The bell called the crowns, the squadron broke in, or the city saw the dawn. */
  | { kind: 'bell' }
  | { kind: 'fallen' }
  | { kind: 'dawn'; way: NightWay }
  /** The flag that was raised for good, and the gold the city sends under it; the gold is told once. */
  | { kind: 'ending'; ending: EndingId }
  | { kind: 'purse'; gold: number }
  | { kind: 'request'; index: number }
  | { kind: 'boat'; choice: BoatChoice }
  /** Settlers put ashore just now; told once, not kept in the journal. */
  | { kind: 'settlers'; count: number }
  /** A foreign merchant at the quay, and people who found the way themselves; not kept either. */
  | { kind: 'merchant'; goodId: GoodId }
  | { kind: 'newcomers'; count: number }
  /** Mooring fees kept for the captain; not kept in the journal either. */
  | { kind: 'dues'; gold: number }
  | { kind: 'lamp'; state: Lamp }
  /** Kruk's ships in the bay, what he was told, and what came of it. */
  | { kind: 'kruk' }
  | { kind: 'answer'; choice: KrukAnswer }
  | { kind: 'held' }
  | { kind: 'raid'; grain: number; goods: number }
  | { kind: 'pieter'; state: 'repaid' | 'left' }
  /** A new pin in don Enrique's map, counted from 0, and what he was told at the table. */
  | { kind: 'trace'; index: number }
  | { kind: 'deal'; answer: SaldanaAnswer }
  /** The first town: a house cleared, something useful found in it, a page read at school. */
  | { kind: 'cleared'; place: QuarterPlaceId }
  | { kind: 'find'; place: QuarterPlaceId }
  | { kind: 'page'; page: JournalPageId }
)

const raidersJournal = (village: Village): IslandEvent[] => {
  const { cameOn, answer, heldOn, lastRaid, pieter } = raidersOf(village) ?? {}
  return [
    ...(cameOn === undefined ? [] : [{ kind: 'kruk', day: cameOn } as const]),
    ...(pieter ? [{ kind: 'pieter', day: pieter.day, state: pieter.state } as const] : []),
    ...(answer && answer.day !== heldOn
      ? [{ kind: 'answer', day: answer.day, choice: answer.choice } as const]
      : []),
    ...(heldOn === undefined ? [] : [{ kind: 'held', day: heldOn } as const]),
    ...(lastRaid ? [{ kind: 'raid', ...lastRaid } as const] : []),
  ]
}

const saldanaJournal = (village: Village): IslandEvent[] => {
  const { traces = [], deal } = saldanaOf(village) ?? {}
  return [
    ...traces.map(({ day }, index): IslandEvent => ({ kind: 'trace', day, index })),
    ...(deal ? [{ kind: 'deal', ...deal } as const] : []),
  ]
}

const quarterJournal = ({ town }: Village): IslandEvent[] => {
  const quarter = town?.port?.quarter
  if (!quarter) return []
  const { sites, finds, read } = quarter
  return [
    ...QUARTER_PLACE_IDS.flatMap((place): IslandEvent[] => {
      const cleared = sites[place].builtOn
      const found = finds[place]
      return [
        ...(cleared === undefined ? [] : [{ kind: 'cleared', day: cleared, place } as const]),
        ...(found === undefined ? [] : [{ kind: 'find', day: found, place } as const]),
      ]
    }),
    ...JOURNAL_PAGE_IDS.flatMap((page): IslandEvent[] => {
      const day = read[page]
      return day === undefined ? [] : [{ kind: 'page', day, page }]
    }),
  ]
}

const cityJournal = (village: Village): IslandEvent[] => {
  const city = cityOf(village)
  if (!city) return []
  const seals = (Object.entries(city.letters) as [CrownId, CrownLetter][]).flatMap(
    ([crown, { sealedOn }]): IslandEvent[] =>
      sealedOn === undefined ? [] : [{ kind: 'seal', day: sealedOn, crown }],
  )
  const { night, lostOn = [], held, ending } = city
  return [
    { kind: 'city', day: city.foundedOn, name: village.name },
    ...seals,
    ...lostOn.map((day): IslandEvent => ({ kind: 'fallen', day })),
    ...(night ? [{ kind: 'bell', day: night.struckOn } as const] : []),
    ...(held ? [{ kind: 'dawn', ...held } as const] : []),
    ...(ending ? [{ kind: 'ending', day: ending.day, ending: ending.kind } as const] : []),
  ]
}

const villageJournal = (village: Village): IslandEvent[] => {
  const { foundedOn, name, requests, boat, town } = village
  return [
    { kind: 'founding', day: foundedOn, name },
    ...requests.map((day, index): IslandEvent => ({ kind: 'request', day, index })),
    ...(town ? [{ kind: 'town', day: town.foundedOn, name } as const] : []),
    ...(town?.port ? [{ kind: 'port', day: town.port.foundedOn, name } as const] : []),
    ...(boat ? [{ kind: 'boat', day: boat.day, choice: boat.choice } as const] : []),
    ...raidersJournal(village),
    ...saldanaJournal(village),
    ...quarterJournal(village),
    ...cityJournal(village),
  ]
}

const ALL_BUILDING_IDS: readonly BuildingId[] = [
  ...BUILDING_IDS,
  ...VILLAGE_BUILDING_IDS,
  ...TOWN_BUILDING_IDS,
  ...FREE_PORT_BUILDING_IDS,
  ...CITY_BUILDING_IDS,
]

/** Everything that has happened on the island since the first landing, oldest first. */
export const journalOf = (island: Island): IslandEvent[] => {
  const { landedOn, winter, village } = island
  if (landedOn === undefined) return []
  const built = ALL_BUILDING_IDS.flatMap((building): IslandEvent[] => {
    const { builtOn } = siteOf(island, building)
    return builtOn === undefined ? [] : [{ kind: 'built', day: builtOn, building }]
  })
  return [
    { kind: 'landing', day: landedOn } as const,
    ...built,
    ...(winter
      ? [{ kind: 'winter', day: winter.endedOn, isGood: isGoodWinter(winter) } as const]
      : []),
    ...(village ? villageJournal(village) : []),
  ].sort((a, b) => a.day - b.day)
}

/** What has happened since the captain was last ashore. */
export const newsOf = (island: Island): IslandEvent[] => {
  const { visitedOn, village } = island
  if (visitedOn === undefined) return []
  const { newcomers = 0, secrecy, port } = village?.town ?? {}
  const purse = port?.city?.ending?.purse
  const merchants = secrecy ? merchantsOf(secrecy) : []
  const kept = journalOf(island).filter(({ day }) => day > visitedOn)
  return [
    ...kept,
    ...(newcomers > 0 ? [{ kind: 'newcomers', day: visitedOn, count: newcomers } as const] : []),
    ...merchants
      .filter(({ merchant }) => merchant.cameOn > visitedOn)
      .map(
        ({ merchant: { cameOn, goodId } }): IslandEvent => ({
          kind: 'merchant',
          day: cameOn,
          goodId,
        }),
      ),
    ...(port?.dues ? [{ kind: 'dues', day: visitedOn, gold: port.dues } as const] : []),
    ...(purse ? [{ kind: 'purse', day: visitedOn, gold: purse } as const] : []),
  ]
}

/** Whether a letter from the camp waits in port: once, in the thick of the first winter. */
export const isWinterLetterDue = (island: Island, day: number): boolean =>
  island.landedOn !== undefined &&
  !island.letterRead &&
  !island.winter &&
  day >= island.landedOn + WINTER_LETTER_DAY
