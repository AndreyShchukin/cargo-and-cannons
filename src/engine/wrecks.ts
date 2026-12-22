import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import type { GeoPoint } from '../data/map.ts'
import {
  MAX_WRECKS,
  MERCHANT_WRECK_CHANCE,
  PICKUP_RANGE,
  WRECK_CHANCE,
  WRECK_CHARGES,
  WRECK_CHEST_CHANCE,
  WRECK_DAYS,
  WRECK_DETOUR,
  WRECK_DISTANCE,
  WRECK_MEDICINE,
  WRECK_PROVISIONS,
  WRECK_VALUE,
  type WreckSize,
} from '../data/wrecks.ts'
import type { Haul, Spoils } from './battle.ts'
import { findSeaPath } from './navigation.ts'
import { randomInt, type Rng } from './rng.ts'
import { isAtSea, seaGrid } from './seaGrid.ts'
import { distanceBetween, onChart, wrapLongitude } from './travel.ts'

/** What is left of a lost ship, drifting where it went down, until it sinks or someone takes it. */
export type Wreck = {
  id: string
  at: GeoPoint
  size: WreckSize
  /** The day it goes to the bottom with whatever is still in it. */
  sinksOn: number
  /** What it holds, before the finder's hold and store room have their say. */
  spoils: Spoils
}

export type Wrecks = readonly Wreck[]

const between = (rng: Rng, { min, max }: { min: number; max: number }): number =>
  randomInt(rng, min, max)

/** Fewest units of a good in one lot of a wreck. */
const SMALLEST_LOT = 3

/**
 * A good from the hold of a lost ship; dearer goods are worth fishing out, so
 * they turn up more. Not one so dear that its smallest lot is worth more than `value`.
 */
const pickGood = (rng: Rng, value: number, skip: readonly GoodId[]): GoodId | undefined => {
  const pool = GOOD_IDS.filter(
    (goodId) => !skip.includes(goodId) && GOODS[goodId].basePrice * SMALLEST_LOT <= value,
  )
  const weights = pool.map((goodId) => Math.sqrt(GOODS[goodId].basePrice))
  let roll = rng() * weights.reduce((sum, weight) => sum + weight, 0)
  for (const [index, goodId] of pool.entries()) {
    roll -= weights[index] ?? 0
    if (roll < 0) return goodId
  }
  return pool.at(-1)
}

/** Goods worth about `value` ducats at the usual prices, in one or two lots. */
const wreckGoods = (value: number, kinds: number, rng: Rng): Haul[] => {
  const goods: Haul[] = []
  for (let i = 0; i < kinds; i++) {
    const share = kinds === 1 ? value : value * (i === 0 ? 0.6 : 0.4)
    const goodId = pickGood(
      rng,
      share,
      goods.map((lot) => lot.goodId),
    )
    if (!goodId) break
    goods.push({
      goodId,
      quantity: Math.max(SMALLEST_LOT, Math.round(share / GOODS[goodId].basePrice)),
    })
  }
  return goods
}

/** Everything a wreck of this size holds: a chest of ducats or goods, and now and then some stores. */
export const rollWreckSpoils = (size: WreckSize, rng: Rng): Spoils => {
  const value = between(rng, WRECK_VALUE[size])
  const isChest = rng() < WRECK_CHEST_CHANCE
  const kinds = size === 'merchant' ? randomInt(rng, 1, 2) : 1
  const extra = (odds: { chance: number; min: number; max: number }) =>
    rng() < odds.chance ? between(rng, odds) : undefined
  const charges = extra(WRECK_CHARGES)
  const medicine = extra(WRECK_MEDICINE)
  const provisions = extra(WRECK_PROVISIONS)
  return {
    gold: isChest ? value : 0,
    cargoTaken: false,
    ...(!isChest && { goods: wreckGoods(value, kinds, rng) }),
    ...(charges !== undefined && { charges }),
    ...(medicine !== undefined && { medicine }),
    ...(provisions !== undefined && { provisions }),
  }
}

/** The point `miles` away from `from` on a bearing in degrees clockwise from north. */
const pointAway = (from: GeoPoint, bearing: number, miles: number): GeoPoint => {
  const radians = (bearing * Math.PI) / 180
  const lat = from.lat + (miles * Math.cos(radians)) / 60
  const lon = from.lon + (miles * Math.sin(radians)) / (60 * Math.cos((from.lat * Math.PI) / 180))
  return onChart({ lat, lon })
}

/** Tries to find open water within sight of the ship that she can reach without going round a cape. */
const SPOT_TRIES = 10

/** A new wreck somewhere in sight of `at`, off the ship's course; undefined if no open water fits. */
export const spawnWreckNear = (at: GeoPoint, day: number, rng: Rng): Wreck | undefined => {
  const grid = seaGrid()
  for (let i = 0; i < SPOT_TRIES; i++) {
    const miles = between(rng, WRECK_DISTANCE)
    const spot = pointAway(at, rng() * 360, miles)
    if (!isAtSea(grid, spot)) continue
    const path = findSeaPath(at, spot, grid)
    if (!path || path.distance > miles * WRECK_DETOUR) continue
    const size: WreckSize = rng() < MERCHANT_WRECK_CHANCE ? 'merchant' : 'boat'
    return {
      id: `w${day}`,
      at: spot,
      size,
      sinksOn: day + between(rng, WRECK_DAYS),
      spoils: rollWreckSpoils(size, rng),
    }
  }
  return undefined
}

/** On a day under way, sometimes wreckage turns up in sight: rarer still with the seas already full of it. */
export const maybeSpawnWreck = (
  wrecks: Wrecks,
  at: GeoPoint,
  day: number,
  rng: Rng,
  luck = 1,
): Wrecks => {
  if (wrecks.length >= MAX_WRECKS || rng() >= WRECK_CHANCE * luck) return wrecks
  const wreck = spawnWreckNear(at, day, rng)
  return wreck ? [...wrecks, wreck] : wrecks
}

/** Wrecks still afloat on `day`. */
export const afloatWrecks = (wrecks: Wrecks, day: number): Wrecks =>
  wrecks.filter(({ sinksOn }) => sinksOn > day)

/** Distance in nautical miles from a point to the straight leg between two others. */
const milesToLeg = (point: GeoPoint, a: GeoPoint, b: GeoPoint): number => {
  const cos = Math.cos((point.lat * Math.PI) / 180)
  // Measured from the wreck, the short way round, so a leg across the Pacific edge still counts.
  const flat = ({ lat, lon }: GeoPoint) => ({ x: wrapLongitude(lon - point.lon) * 60 * cos, y: lat * 60 })
  const p = flat(point)
  const s = flat(a)
  const e = flat(b)
  const dx = e.x - s.x
  const dy = e.y - s.y
  const length = dx * dx + dy * dy
  const t =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / length))
  return Math.hypot(p.x - (s.x + t * dx), p.y - (s.y + t * dy))
}

/** Whether a ship sailing along `track` passes close enough to take the wreck aboard. */
export const isPassedBy = (wreck: Wreck, track: readonly GeoPoint[]): boolean => {
  const [first] = track
  if (!first) return false
  if (track.length === 1) return distanceBetween(wreck.at, first) <= PICKUP_RANGE
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1] ?? first
    const b = track[i] ?? first
    if (milesToLeg(wreck.at, a, b) <= PICKUP_RANGE) return true
  }
  return false
}
