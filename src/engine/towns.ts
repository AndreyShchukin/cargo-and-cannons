import { GOODS, type GoodId } from '../data/goods.ts'
import {
  PORT_IDS,
  PORTS,
  TARGET_STOCK_FACTOR,
  goodRole,
  marketDepth,
  type PortId,
} from '../data/ports.ts'
import type { MarketState } from './market.ts'
import { createRng } from './rng.ts'

/**
 * How big and busy a town is: 1 at the start of the game. A town that gets
 * more of what it eats than it needs grows, a starved one shrinks, and a
 * town nobody looks after slowly settles back to 1.
 */
export const MIN_TOWN_SIZE = 0.6
export const MAX_TOWN_SIZE = 1.8
export const START_TOWN_SIZE = 1

/** Size gained per day for each point the supply stands above 1 (and lost below). */
export const TOWN_GROWTH_RATE = 0.01
/** Share of the way back to size 1 a town drifts each day on its own. */
export const TOWN_DRIFT_RATE = 0.005
/** Supply this close to 1 counts as just enough: an ordinary week neither builds nor starves a town. */
export const SUPPLY_DEADBAND = 0.05
/** A supply ratio counts for at most this much: flooding one good does not build a city. */
export const MAX_SUPPLY_RATIO = 2

/** Chance per town per day that a shortage starts: about one every four months. */
export const SHORTAGE_CHANCE = 1 / 120
export const SHORTAGE_DAYS = 20
/** While a shortage lasts, the good's stock drifts towards only this share of its target. */
export const SHORTAGE_FACTOR = 0.3

/** One of the goods a town eats has stopped coming in: a bad harvest, a war, a blockade. */
export type Shortage = { good: GoodId; until: number; cause: ShortageCause }

export type ShortageCause = 'harvest' | 'war' | 'blockade'

export type Town = {
  size: number
  shortage?: Shortage
}

export type Towns = Record<PortId, Town>

export const createTowns = (): Towns =>
  Object.fromEntries(PORT_IDS.map((id) => [id, { size: START_TOWN_SIZE }])) as Towns

/** Saves from before towns grew: every town at the starting size. */
export const townsOf = (towns: Towns | undefined): Towns => towns ?? createTowns()

export const townSize = (towns: Towns | undefined, portId: PortId): number =>
  towns?.[portId]?.size ?? START_TOWN_SIZE

/**
 * Stock the port's market drifts back to each day. A bigger town makes more of
 * its own goods and eats more of what it buys in, so it keeps less of those.
 */
export const townTarget = (portId: PortId, goodId: GoodId, size = START_TOWN_SIZE): number => {
  const role = goodRole(portId, goodId)
  const base = GOODS[goodId].referenceStock * TARGET_STOCK_FACTOR[role] * marketDepth(portId)
  if (role === 'produces') return Math.round(base * size)
  if (role === 'consumes') return Math.round(base / size)
  return Math.round(base)
}

/** Target today: during a shortage the missing good stops coming in. */
export const marketTarget = (
  towns: Towns | undefined,
  portId: PortId,
  goodId: GoodId,
  day: number,
): number => {
  const town = towns?.[portId]
  const target = townTarget(portId, goodId, town?.size)
  const shortage = town?.shortage
  if (shortage && shortage.good === goodId && day < shortage.until) {
    return Math.round(target * SHORTAGE_FACTOR)
  }
  return target
}

/** How well one good the town eats is supplied: stock over the town's usual need, 0–2. */
export const supplyRatio = (
  market: MarketState,
  portId: PortId,
  goodId: GoodId,
  size: number,
): number => {
  const need = townTarget(portId, goodId, size)
  return Math.min(MAX_SUPPLY_RATIO, market[portId][goodId] / need)
}

/** The town's supply as a whole: the mean ratio over all it eats; 1 is just enough. */
export const townSupply = (market: MarketState, portId: PortId, size: number): number => {
  const eats = PORTS[portId].consumes
  const total = eats.reduce((sum, goodId) => sum + supplyRatio(market, portId, goodId, size), 0)
  return total / eats.length
}

export type SupplyLevel = 'plenty' | 'enough' | 'short'

export const supplyLevel = (ratio: number): SupplyLevel =>
  ratio >= 1.15 ? 'plenty' : ratio >= 0.85 ? 'enough' : 'short'

/** Change in size over one day for a town with this supply. */
export const sizeChange = (size: number, supply: number): number => {
  const gap = supply - 1
  const felt = Math.sign(gap) * Math.max(0, Math.abs(gap) - SUPPLY_DEADBAND)
  return TOWN_GROWTH_RATE * felt - TOWN_DRIFT_RATE * (size - START_TOWN_SIZE)
}

const clampSize = (size: number): number => Math.min(MAX_TOWN_SIZE, Math.max(MIN_TOWN_SIZE, size))

const CAUSES: readonly ShortageCause[] = ['harvest', 'war', 'blockade']

/** Whether a shortage starts in this town on this day; the same day always rolls the same. */
export const shortageOn = (portId: PortId, day: number): Shortage | undefined => {
  const random = createRng(day * 3301 + PORT_IDS.indexOf(portId) * 65_537 + 23)
  if (random() >= SHORTAGE_CHANCE) return undefined
  const eats = PORTS[portId].consumes
  const good = eats[Math.floor(random() * eats.length)] ?? eats[0]
  const cause = CAUSES[Math.floor(random() * CAUSES.length)] ?? 'harvest'
  if (!good) return undefined
  return { good, until: day + SHORTAGE_DAYS, cause }
}

/** Towns whose size crossed into another class today, for the day's news. */
export type TownChange = { portId: PortId; from: TownClass; to: TownClass }

/**
 * One day for every town: each grows or shrinks by how well it was supplied
 * at dawn, an old shortage ends, and now and then a new one starts.
 */
export const advanceTowns = (
  towns: Towns | undefined,
  market: MarketState,
  day: number,
): { towns: Towns; changes: TownChange[]; shortages: PortId[] } => {
  const before = townsOf(towns)
  const changes: TownChange[] = []
  const shortages: PortId[] = []
  const entries = PORT_IDS.map((portId) => {
    const town = before[portId]
    const size = clampSize(town.size + sizeChange(town.size, townSupply(market, portId, town.size)))
    const from = townClass(town.size)
    const to = townClass(size)
    if (from !== to) changes.push({ portId, from, to })
    const ongoing = town.shortage && day < town.shortage.until ? town.shortage : undefined
    const shortage = ongoing ?? shortageOn(portId, day)
    if (shortage && !ongoing) shortages.push(portId)
    return [portId, shortage ? { size, shortage } : { size }] as const
  })
  return { towns: Object.fromEntries(entries) as Towns, changes, shortages }
}

export type TownClass = 'village' | 'town' | 'city'

/** The word on the map: under 0.85 a small town, from 1.25 a great city. */
export const townClass = (size: number): TownClass =>
  size < 0.85 ? 'village' : size >= 1.25 ? 'city' : 'town'

export const TOWN_CLASS_NAMES = {
  village: 'Містечко',
  town: 'Місто',
  city: 'Велике місто',
} as const satisfies Record<TownClass, string>

export const SHORTAGE_NAMES = {
  harvest: 'неврожай',
  war: 'війна',
  blockade: 'блокада',
} as const satisfies Record<ShortageCause, string>

/** Whether the town has been growing or shrinking: size against its supply right now. */
export type TownTrend = 'up' | 'down' | 'steady'

export const townTrend = (
  market: MarketState,
  towns: Towns | undefined,
  portId: PortId,
): TownTrend => {
  const size = townSize(towns, portId)
  const change = sizeChange(size, townSupply(market, portId, size))
  return change > 0.0005 ? 'up' : change < -0.0005 ? 'down' : 'steady'
}

/** Every town's class, for the port dots on the map. */
export const townClassesOf = (towns: Towns | undefined): Record<PortId, TownClass> =>
  Object.fromEntries(PORT_IDS.map((id) => [id, townClass(townSize(towns, id))])) as Record<
    PortId,
    TownClass
  >

/** Shortages going on today, in map order. */
export const shortagesNow = (
  towns: Towns | undefined,
  day: number,
): { portId: PortId; shortage: Shortage }[] =>
  PORT_IDS.flatMap((portId) => {
    const shortage = towns?.[portId]?.shortage
    return shortage && day < shortage.until ? [{ portId, shortage }] : []
  })
