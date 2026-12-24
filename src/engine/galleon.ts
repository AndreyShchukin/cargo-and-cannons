import {
  BELL_AIR,
  CHAIN_RISK,
  DIVER_CHANCE,
  DIVER_LOST,
  DIVER_PRICE,
  DIVES,
  DIVING_RANGE,
  GALLEON_XP,
  HEAVY_BELL_RISK,
  LIFT_IDS,
  LIFTS,
  WORN_CHAIN_RISK,
  WRECK_NEAREST,
  WRECK_SITE_IDS,
  WRECK_SITES,
  WRECK_VOYAGE,
  type LiftId,
  type WreckSiteId,
} from '../data/galleon.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { findSeaPath } from './navigation.ts'
import { createRng, randomInt } from './rng.ts'
import { distanceBetween } from './travel.ts'
import { isWonderDue, treasureRange, type Wonders } from './treasure.ts'

/** The sunken galleon: a diver's word in a tavern, the bell let down to her, and when the chain parts. */

/** Trips made for each kind of find. */
export type Lifted = Readonly<Record<LiftId, number>>

export const NOTHING_LIFTED: Lifted = { chests: 0, guns: 0, cabin: 0 }

/** The bell on the bottom: air left, trips made from it, and what lies in it. */
export type Dive = { air: number; trips: number; lifted: Lifted }

export type Galleon = {
  /** What she holds and when the chain parts follow from this number. */
  seed: number
  site: WreckSiteId
  /** The ship lies over the wreck and the bell is ready. */
  isMoored?: true
  /** Dives already made, and what they brought on deck. */
  dives: number
  raised: Lifted
  dive?: Dive
  /** The chain has parted: what went down with the bell, and divers lost. */
  parted?: { lost: Lifted; drowned: number }
}

export const wreckAt = (galleon: Galleon): GeoPoint => WRECK_SITES[galleon.site].at

/** Whether this very spot is where a galleon may lie: a course set for her ends there. */
export const isWreckPoint = (at: GeoPoint): boolean =>
  WRECK_SITE_IDS.some((id) => WRECK_SITES[id].at.lat === at.lat && WRECK_SITES[id].at.lon === at.lon)

export const isOverWreck = (galleon: Galleon, at: GeoPoint): boolean =>
  distanceBetween(at, wreckAt(galleon)) <= DIVING_RANGE

const sitesByPort = new Map<PortId, readonly WreckSiteId[]>()

/** The wreck sites a ship can reach from this port without a voyage round the world. */
export const sitesFrom = (portId: PortId): readonly WreckSiteId[] => {
  const known = sitesByPort.get(portId)
  if (known) return known
  const port = PORT_POSITIONS[portId]
  const sites = WRECK_SITE_IDS.filter((id) => {
    const { at } = WRECK_SITES[id]
    const miles = distanceBetween(port, at)
    if (miles < WRECK_NEAREST || miles > WRECK_VOYAGE) return false
    const path = findSeaPath(port, at)
    return path !== undefined && path.distance <= WRECK_VOYAGE
  })
  sitesByPort.set(portId, sites)
  return sites
}

/** An old diver's price today for telling where the galleon lies; undefined when he is not in. */
export const diverPrice = (
  wonders: Wonders,
  tavern: { portId: PortId; day: number; level: number },
): number | undefined => {
  if (!isWonderDue(wonders)) return undefined
  const luck = createRng(tavern.day * 4789 + PORT_IDS.indexOf(tavern.portId) * 68_917 + 3)()
  if (luck >= DIVER_CHANCE || sitesFrom(tavern.portId).length === 0) return undefined
  return Math.round((treasureRange(tavern.level).min * DIVER_PRICE) / 10) * 10
}

/** The wreck an old diver of this port tells of. */
export const hearOfGalleon = (portId: PortId, seed: number): Galleon | undefined => {
  const sites = sitesFrom(portId)
  const site = sites[Math.floor(createRng(seed + 7)() * sites.length)]
  return site && { seed, site, dives: 0, raised: NOTHING_LIFTED }
}

const addLifted = (a: Lifted, b: Lifted): Lifted => ({
  chests: a.chests + b.chests,
  guns: a.guns + b.guns,
  cabin: a.cabin + b.cabin,
})

/** What is still down there, counting what lies in the bell as taken. */
export const leftInWreck = (galleon: Galleon): Lifted => {
  const taken = addLifted(galleon.raised, galleon.dive?.lifted ?? NOTHING_LIFTED)
  return {
    chests: LIFTS.chests.count - taken.chests,
    guns: LIFTS.guns.count - taken.guns,
    cabin: LIFTS.cabin.count - taken.cabin,
  }
}

const isEmpty = (lifted: Lifted): boolean => LIFT_IDS.every((id) => lifted[id] === 0)

/** Nothing more to dive for, or nothing to dive with. */
export const isDivingOver = (galleon: Galleon): boolean =>
  !galleon.dive &&
  (galleon.parted !== undefined || galleon.dives >= DIVES || isEmpty(leftInWreck(galleon)))

/** Chance that the chain parts on the next trip for this; undefined when there is no air for it or nothing left. */
export const liftRisk = (galleon: Galleon, lift: LiftId): number | undefined => {
  const { dive, dives } = galleon
  const base = dive && CHAIN_RISK[dive.trips]
  if (!dive || base === undefined || dive.air < LIFTS[lift].air || leftInWreck(galleon)[lift] <= 0)
    return undefined
  return base + dives * WORN_CHAIN_RISK + LIFTS[lift].risk + dive.lifted.guns * HEAVY_BELL_RISK
}

/** Lets the bell down with fresh air in it. */
export const lowerBell = (galleon: Galleon): Galleon =>
  galleon.dive || isDivingOver(galleon)
    ? galleon
    : { ...galleon, dive: { air: BELL_AIR, trips: 0, lifted: NOTHING_LIFTED } }

/** One trip from the bell to the wreck and back, unless the chain parts. */
export const liftFrom = (galleon: Galleon, lift: LiftId, spareHands: number): Galleon => {
  const risk = liftRisk(galleon, lift)
  const { dive, ...above } = galleon
  if (!dive || risk === undefined) return galleon
  // Each trip has its own luck, whatever was done before it, so nothing is gained by trying again.
  const rng = createRng(galleon.seed + 7919 * (galleon.dives * 10 + dive.trips + 1))
  if (rng() < risk) {
    const drowned = spareHands > 0 && rng() < DIVER_LOST ? 1 : 0
    return { ...above, dives: above.dives + 1, parted: { lost: dive.lifted, drowned } }
  }
  return {
    ...above,
    dive: {
      air: dive.air - LIFTS[lift].air,
      trips: dive.trips + 1,
      lifted: { ...dive.lifted, [lift]: dive.lifted[lift] + 1 },
    },
  }
}

/** Winds the bell up: what lies in it is safe on deck. */
export const raiseBell = (galleon: Galleon): Galleon => {
  const { dive, ...above } = galleon
  if (!dive) return galleon
  return { ...above, dives: above.dives + 1, raised: addLifted(above.raised, dive.lifted) }
}

const shareOf = (lifted: Lifted): number =>
  LIFT_IDS.reduce((sum, id) => sum + LIFTS[id].share * lifted[id], 0)

const WHOLE_WRECK = shareOf({
  chests: LIFTS.chests.count,
  guns: LIFTS.guns.count,
  cabin: LIFTS.cabin.count,
})

/** Ducats this is worth to a captain of this level: silver by weight, bronze to the founders. */
export const liftedGold = (galleon: Galleon, lifted: Lifted, level: number): number => {
  const { min, max } = treasureRange(level)
  return Math.round(shareOf(lifted) * randomInt(createRng(galleon.seed + 17), min, max))
}

export const galleonXp = (lifted: Lifted): number =>
  Math.round((GALLEON_XP * shareOf(lifted)) / WHOLE_WRECK)
