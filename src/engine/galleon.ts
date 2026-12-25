import {
  DIVER_CHANCE,
  DIVER_PRICE,
  DIVES,
  DIVING_RANGE,
  GALLEON_XP,
  LOAD_KINDS,
  LOADS,
  WRECK_NEAREST,
  WRECK_SITE_IDS,
  WRECK_SITES,
  WRECK_VOYAGE,
  type LoadKind,
  type WreckSiteId,
} from '../data/galleon.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { kindOf, loadsOf, type DiveRun, type DiveSetup, type LoadId } from './diving.ts'
import { findSeaPath } from './navigation.ts'
import { createRng, randomInt } from './rng.ts'
import { distanceBetween } from './travel.ts'
import { isWonderDue, treasureRange, type Wonders } from './treasure.ts'

/** The sunken galleon: a diver's word in a tavern, the dives made to her, and what they bring. */

export type Galleon = {
  /** What she holds and where it lies follow from this number. */
  seed: number
  site: WreckSiteId
  /** The ship lies over the wreck and the bell is ready. */
  isMoored?: true
  /** Dives already made, and the loads they brought on deck. */
  dives: number
  raised: readonly LoadId[]
  /** The chain of the bell: 1 when sound, 0 when it parts. */
  chain: number
  /** The bell is down and the diver at work. */
  isBelow?: true
  /** The chain has parted: what went down with the bell, and divers lost. */
  parted?: { lost: readonly LoadId[]; drowned: number }
}

export const wreckAt = (galleon: Galleon): GeoPoint => WRECK_SITES[galleon.site].at

/** Whether this very spot is where a galleon may lie: a course set for her ends there. */
export const isWreckPoint = (at: GeoPoint): boolean =>
  WRECK_SITE_IDS.some(
    (id) => WRECK_SITES[id].at.lat === at.lat && WRECK_SITES[id].at.lon === at.lon,
  )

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
  return site && { seed, site, dives: 0, raised: [], chain: 1 }
}

/** Loads still down there. */
export const leftInWreck = (galleon: Galleon): LoadId[] =>
  loadsOf(galleon.seed).flatMap(({ id }) => (galleon.raised.includes(id) ? [] : [id]))

/** How many loads of each kind there are among these. */
export const countLoads = (loads: readonly LoadId[]): Record<LoadKind, number> => {
  const count = (kind: LoadKind) => loads.filter((id) => kindOf(id) === kind).length
  return { chest: count('chest'), guns: count('guns'), cabin: count('cabin') }
}

/** Nothing more to dive for, or nothing to dive with. */
export const isDivingOver = (galleon: Galleon): boolean =>
  !galleon.isBelow &&
  (galleon.parted !== undefined || galleon.dives >= DIVES || leftInWreck(galleon).length === 0)

export const lowerBell = (galleon: Galleon): Galleon =>
  galleon.isBelow || isDivingOver(galleon) ? galleon : { ...galleon, isBelow: true }

export const diveSetup = ({ seed, dives, chain, raised }: Galleon): DiveSetup => ({
  seed,
  dive: dives,
  chain,
  raised,
})

/** What a dive came to, as the live game leaves it. */
export type DiveOutcome = Pick<DiveRun, 'stowed' | 'chain' | 'end' | 'drowned'>

/** The bell comes up with all that lies in it, or the chain has parted and it stays below. */
export const endDive = (
  galleon: Galleon,
  { stowed, chain, end, drowned }: DiveOutcome,
  spareHands: number,
): Galleon => {
  if (!galleon.isBelow) return galleon
  const { isBelow: _up, ...above } = galleon
  const dives = above.dives + 1
  if (end === 'parted')
    return {
      ...above,
      dives,
      chain: 0,
      parted: { lost: stowed, drowned: drowned && spareHands > 0 ? 1 : 0 },
    }
  const fresh = stowed.filter((id) => !above.raised.includes(id))
  return { ...above, dives, chain, raised: [...above.raised, ...fresh] }
}

/** The dive as the divers make it by themselves, where the live game cannot be shown. */
export const diveUnseen = (galleon: Galleon): DiveOutcome => ({
  stowed: leftInWreck(galleon).slice(0, UNSEEN_LOADS),
  chain: galleon.chain,
  end: 'raised',
})

const UNSEEN_LOADS = 3

const shareOf = (loads: readonly LoadId[]): number =>
  loads.reduce((sum, id) => sum + LOADS[kindOf(id)].share, 0)

const WHOLE_WRECK = LOAD_KINDS.reduce((sum, kind) => sum + LOADS[kind].count * LOADS[kind].share, 0)

/** Ducats this is worth to a captain of this level: silver by weight, bronze to the founders. */
export const loadsGold = (galleon: Galleon, loads: readonly LoadId[], level: number): number => {
  const { min, max } = treasureRange(level)
  return Math.round(shareOf(loads) * randomInt(createRng(galleon.seed + 17), min, max))
}

export const galleonXp = (loads: readonly LoadId[]): number =>
  Math.round((GALLEON_XP * shareOf(loads)) / WHOLE_WRECK)
