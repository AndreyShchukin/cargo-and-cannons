import type { GoodId } from '../data/goods.ts'
import {
  BUILDING_IDS,
  BUILDINGS,
  CAMP_DAILY_GRAIN,
  CAMP_FIRST_GRAIN,
  CAMP_GRAIN_ROOM,
  CAMP_PEOPLE,
  FIRST_WINTER_DAYS,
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
  type Need,
  type VillageBuildingId,
} from '../data/island.ts'
import type { GeoPoint } from '../data/map.ts'
import { TOWN_GRAIN_ROOM, TOWN_GRAIN_SHARE } from '../data/town.ts'
import { MARKET_GRAIN_ROOM, VILLAGE_GRAIN_SHARE, type BoatChoice } from '../data/village.ts'
import { isRaidDay, sacked, withRaid, type KrukAnswer } from './raiders.ts'
import type { Lamp } from './secrecy.ts'
import { distanceBetween } from './travel.ts'
import { advanceVillage, raidersOf, withRaiders, type Village } from './village.ts'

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

const EMPTY_SITE: Site = { given: {} }

/** A building's site, in whichever age it belongs to; bare ground until that age comes. */
export const siteOf = (island: Island, id: BuildingId): Site =>
  isCampBuilding(id)
    ? island.sites[id]
    : ((isVillageSite(id) ? island.village?.sites[id] : island.village?.town?.sites[id]) ??
      EMPTY_SITE)

const withSite = (island: Island, id: BuildingId, site: Site): Island => {
  if (isCampBuilding(id)) return { ...island, sites: { ...island.sites, [id]: site } }
  const { village } = island
  if (!village) return island
  if (isVillageSite(id))
    return { ...island, village: { ...village, sites: { ...village.sites, [id]: site } } }
  const { town } = village
  return town
    ? {
        ...island,
        village: { ...village, town: { ...town, sites: { ...town.sites, [id]: site } } },
      }
    : island
}

/** What can be built in the island's present age. */
export const buildingsNow = (island: Island): readonly BuildingId[] =>
  island.village?.town ? TOWN_BUILDING_IDS : island.village ? VILLAGE_BUILDING_IDS : BUILDING_IDS

/** The island's present age, from 0: its place in `EPOCHS`. */
export const ageOf = ({ village }: Island): number => (village?.town ? 2 : village ? 1 : 0)

export const peopleOf = (island: Island): number => island.village?.people ?? CAMP_PEOPLE

export const isBuilt = (island: Island, id: BuildingId): boolean =>
  siteOf(island, id).builtOn !== undefined

export const builtCount = (island: Island): number =>
  BUILDING_IDS.filter((id) => isBuilt(island, id)).length

export const isCampComplete = (island: Island): boolean =>
  builtCount(island) === BUILDING_IDS.length

/** Most grain the camp can keep. */
export const grainRoom = (island: Island): number => {
  if (island.village?.town) return TOWN_GRAIN_ROOM
  if (isBuilt(island, 'market')) return MARKET_GRAIN_ROOM
  return isBuilt(island, 'store') ? STOREHOUSE_GRAIN_ROOM : CAMP_GRAIN_ROOM
}

/** The share of its bread the place cannot grow itself. */
const grainShare = (island: Island): number => {
  if (island.village) return island.village.town ? TOWN_GRAIN_SHARE : VILLAGE_GRAIN_SHARE
  return isBuilt(island, 'garden') ? GARDEN_GRAIN_SHARE : 1
}

export const dailyGrain = (island: Island): number =>
  ((CAMP_DAILY_GRAIN * peopleOf(island)) / CAMP_PEOPLE) * grainShare(island)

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
const sackSite = (site: Site): { site: Site; taken: number } => {
  if (site.daysLeft !== undefined || site.builtOn !== undefined) return { site, taken: 0 }
  const lots = Object.entries(site.given).map(([goodId, units]) => ({ goodId, ...sacked(units) }))
  return {
    site: { given: Object.fromEntries(lots.map(({ goodId, left }) => [goodId, left])) },
    taken: lots.reduce((sum, { taken }) => sum + taken, 0),
  }
}

/** A raid: a third of the grain, the fish and the building goods is gone. The people hide in the hills. */
export const sackIsland = (island: Island, day: number): Island => {
  const { village } = island
  const raiders = village && raidersOf(village)
  if (!village?.town || !raiders) return island
  const grain = sacked(island.grain)
  const fish = sacked(village.catch)
  const { hospital, shipyard, lighthouse } = village.town.sites
  const sites = {
    hospital: sackSite(hospital),
    shipyard: sackSite(shipyard),
    lighthouse: sackSite(lighthouse),
  }
  const goods = fish.taken + TOWN_BUILDING_IDS.reduce((sum, id) => sum + sites[id].taken, 0)
  const town = {
    ...village.town,
    sites: {
      hospital: sites.hospital.site,
      shipyard: sites.shipyard.site,
      lighthouse: sites.lighthouse.site,
    },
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

/** A day in the camp: the people eat, the fed ones build, and one day winter is over. */
export const advanceIsland = (
  island: Island,
  day: number,
  /** A foreign ship saw the captain close to the island today. */
  isSighted = false,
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
          village: advanceVillage(island.village, day, true, isSighted),
        }),
      }
    : {
        ...island,
        hungryDays: island.hungryDays + 1,
        ...(island.village && {
          village: advanceVillage(island.village, day, false, isSighted),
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
  | { kind: 'request'; index: number }
  | { kind: 'boat'; choice: BoatChoice }
  /** Settlers put ashore just now; told once, not kept in the journal. */
  | { kind: 'settlers'; count: number }
  /** A foreign merchant at the quay, and people who found the way themselves; not kept either. */
  | { kind: 'merchant'; goodId: GoodId }
  | { kind: 'newcomers'; count: number }
  | { kind: 'lamp'; state: Lamp }
  /** Kruk's ships in the bay, what he was told, and what came of it. */
  | { kind: 'kruk' }
  | { kind: 'answer'; choice: KrukAnswer }
  | { kind: 'held' }
  | { kind: 'raid'; grain: number; goods: number }
  | { kind: 'pieter'; state: 'repaid' | 'left' }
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

const villageJournal = (village: Village): IslandEvent[] => {
  const { foundedOn, name, requests, boat, town } = village
  return [
    { kind: 'founding', day: foundedOn, name },
    ...requests.map((day, index): IslandEvent => ({ kind: 'request', day, index })),
    ...(town ? [{ kind: 'town', day: town.foundedOn, name } as const] : []),
    ...(boat ? [{ kind: 'boat', day: boat.day, choice: boat.choice } as const] : []),
    ...raidersJournal(village),
  ]
}

const ALL_BUILDING_IDS: readonly BuildingId[] = [
  ...BUILDING_IDS,
  ...VILLAGE_BUILDING_IDS,
  ...TOWN_BUILDING_IDS,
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
  const { merchant } = village?.town?.secrecy ?? {}
  const { newcomers = 0 } = village?.town ?? {}
  const kept = journalOf(island).filter(({ day }) => day > visitedOn)
  return [
    ...kept,
    ...(newcomers > 0 ? [{ kind: 'newcomers', day: visitedOn, count: newcomers } as const] : []),
    ...(merchant && merchant.cameOn > visitedOn
      ? [{ kind: 'merchant', day: merchant.cameOn, goodId: merchant.goodId } as const]
      : []),
  ]
}

/** Whether a letter from the camp waits in port: once, in the thick of the first winter. */
export const isWinterLetterDue = (island: Island, day: number): boolean =>
  island.landedOn !== undefined &&
  !island.letterRead &&
  !island.winter &&
  day >= island.landedOn + WINTER_LETTER_DAY
