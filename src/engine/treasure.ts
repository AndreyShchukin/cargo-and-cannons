import { GOODS, type GoodId } from '../data/goods.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { OPEN_PORT_IDS, PORT_IDS, type PortId } from '../data/ports.ts'
import type { RelicId } from '../data/relics.ts'
import {
  AMBUSH_DEAD,
  AMBUSH_LOOT_LOSS,
  BOTTLE_CHANCE,
  BOTTLE_CHANCE_STEP,
  BURIED_GOODS,
  HOLDS_CAP,
  LANDING_RANGE,
  LAYERS,
  PARTIES,
  PILOT_HINT_PRICE,
  PILOT_MAP_CHANCE,
  PILOT_MAP_PRICE,
  PIRATE_MAP_CHANCE,
  PORT_CLEARANCE,
  QUIET_SEA_DAYS,
  SCRAP_BROKEN,
  SCRAP_LAND,
  SCRAP_MILES,
  TREASURE_DISTANCE,
  TREASURE_VALUE,
  TREASURE_VOYAGE,
  WRECK_MAP_CHANCE,
  type PartyId,
} from '../data/treasure.ts'
import type { Haul } from './battle.ts'
import type { Dutchman } from './dutchman.ts'
import type { Galleon } from './galleon.ts'
import type { KrakenMeeting } from './krakenMeeting.ts'
import { findSeaPath } from './navigation.ts'
import { rollRelic } from './relics.ts'
import { createRng, randomInt, type Rng } from './rng.ts'
import {
  cellAt,
  cellCentre,
  isOnGrid,
  isWaterCell,
  neighbourCells,
  seaGrid,
  worldSeaGrid,
  type SeaGrid,
} from './seaGrid.ts'
import { distanceBetween, onChart, wrapLongitude } from './travel.ts'
import type { WhaleMeeting } from './whale.ts'

/** How the map came into the captain's hands. */
export type MapSource = 'bottle' | 'wreck' | 'pirate' | 'pilot'

/** A map with a scrap of real coast and a cross on it. */
export type TreasureMap = {
  /** Everything about the chest follows from this number. */
  seed: number
  /** The buried chest, on land. */
  cross: GeoPoint
  /** The water off it, where the boats are lowered. */
  offing: GeoPoint
  source: MapSource
  /** Set once an old pilot has said how far to sail. */
  hinted?: true
}

/** The party ashore and what it has raised so far. */
export type Dig = {
  party: PartyId
  /** Layers dug, one a day. */
  days: number
  gold: number
  goods: readonly Haul[]
  relic?: RelicId
  /** Pirates came on the last day: whether the party held, and the sailors it cost. */
  ambush?: { held: boolean; dead: number }
}

/** The rare adventures: how long since the last, and the one going on. */
export type Wonders = {
  /** Days under way since the last adventure. */
  seaDays: number
  map?: TreasureMap
  dig?: Dig
  kraken?: KrakenMeeting
  /** The wreck an old diver has told of. */
  galleon?: Galleon
  whale?: WhaleMeeting
  dutchman?: Dutchman
}

export const NO_WONDERS: Wonders = { seaDays: 0 }

/** Whether the seas have been quiet long enough for something rare. */
export const isWonderDue = (wonders: Wonders): boolean =>
  !hasWonder(wonders) && wonders.seaDays >= QUIET_SEA_DAYS

/** One adventure at a time: a second never starts before the first is over. */
const hasWonder = ({ map, kraken, galleon, whale, dutchman }: Wonders): boolean =>
  [map, kraken, galleon, whale, dutchman].some((each) => each !== undefined)

/** The day's chance of a bottle with a map in it: nothing while the seas are quiet, then a little more every day. */
export const bottleChance = (wonders: Wonders): number =>
  isWonderDue(wonders) ? BOTTLE_CHANCE + (wonders.seaDays - QUIET_SEA_DAYS) * BOTTLE_CHANCE_STEP : 0

const gridFor = (at: GeoPoint): SeaGrid => (isOnGrid(seaGrid(), at) ? seaGrid() : worldSeaGrid())

const pointAway = (from: GeoPoint, bearing: number, miles: number): GeoPoint => {
  const lat = from.lat + (miles * Math.cos(bearing)) / 60
  const lon = from.lon + (miles * Math.sin(bearing)) / (60 * Math.cos((from.lat * Math.PI) / 180))
  return onChart({ lat, lon })
}

/** How the scrap around a point looks: its share of land, and how broken its coast is. */
export const surveyScrap = (at: GeoPoint): { land: number; broken: number } => {
  const grid = gridFor(at)
  const rows = Array.from({ length: LATTICE }, (_, i) =>
    Array.from({ length: LATTICE }, (_, j) => {
      const north = (i / (LATTICE - 1)) * 2 - 1
      const east = (j / (LATTICE - 1)) * 2 - 1
      const cell = cellAt(grid, {
        lat: at.lat + (north * SCRAP_MILES) / 60,
        lon: at.lon + (east * SCRAP_MILES) / (60 * Math.cos((at.lat * Math.PI) / 180)),
      })
      return cell !== undefined && !isWaterCell(grid, cell)
    }),
  )
  let land = 0
  let broken = 0
  rows.forEach((row, i) =>
    row.forEach((isLand, j) => {
      if (isLand) land++
      if (j > 0 && row[j - 1] !== isLand) broken++
      if (i > 0 && rows[i - 1]?.[j] !== isLand) broken++
    }),
  )
  return { land: land / LATTICE ** 2, broken }
}

const LATTICE = 13
const SITE_TRIES = 1500
/** Looking for a way by sea is slow, so only so many likely spots are tried. */
const PATH_TRIES = 12

type Site = Pick<TreasureMap, 'cross' | 'offing'>

/** Closer to the poles the shores lie under ice. */
const ICE_LATITUDE = 69

/** A lonely shore within reach of the ship, on a coast broken enough to be known by its shape. */
export const findSite = (from: GeoPoint, rng: Rng): Site | undefined => {
  let paths = 0
  const reachable = ({ offing }: Site): boolean => {
    paths++
    const path = findSeaPath(from, offing)
    return path !== undefined && path.distance <= TREASURE_VOYAGE
  }
  const plain: (Site & { broken: number })[] = []
  for (let i = 0; i < SITE_TRIES && paths < PATH_TRIES; i++) {
    const guess = pointAway(
      from,
      rng() * 2 * Math.PI,
      randomInt(rng, TREASURE_DISTANCE.min, TREASURE_DISTANCE.max),
    )
    if (Math.abs(guess.lat) > ICE_LATITUDE) continue
    const grid = gridFor(guess)
    const cell = cellAt(grid, guess)
    if (cell === undefined || !isWaterCell(grid, cell) || grid.coastDistance[cell] !== 1) continue
    const shore = neighbourCells(grid, cell).find((each) => !isWaterCell(grid, each))
    if (shore === undefined) continue
    const offing = cellCentre(grid, cell)
    if (PORT_IDS.some((id) => distanceBetween(PORT_POSITIONS[id], offing) < PORT_CLEARANCE))
      continue
    const { land, broken } = surveyScrap(offing)
    if (land < SCRAP_LAND.min || land > SCRAP_LAND.max || broken < SCRAP_BROKEN.least) continue
    const site = { cross: cellCentre(grid, shore), offing }
    if (broken < SCRAP_BROKEN.good) plain.push({ ...site, broken })
    else if (reachable(site)) return site
  }
  const best = plain
    .sort((a, b) => b.broken - a.broken)
    .find((site) => paths < 2 * PATH_TRIES && reachable(site))
  return best && { cross: best.cross, offing: best.offing }
}

/** A map found today near `at`; undefined in the rare waters with no fitting shore within reach. */
export const drawMap = (at: GeoPoint, seed: number, source: MapSource): TreasureMap | undefined => {
  const site = findSite(at, createRng(seed))
  return site && { seed, source, ...site }
}

export const isAtSite = (map: TreasureMap, at: GeoPoint): boolean =>
  distanceBetween(at, map.offing) <= LANDING_RANGE

/** The nearest port open to all, how far the shore lies from it, and in which of eight directions. */
export const bearingsOf = (
  map: TreasureMap,
): { portId: PortId; miles: number; direction: number } => {
  const nearest = OPEN_PORT_IDS.map((portId) => ({
    portId,
    miles: distanceBetween(PORT_POSITIONS[portId], map.offing),
  })).reduce((best, each) => (each.miles < best.miles ? each : best))
  const port = PORT_POSITIONS[nearest.portId]
  const east = wrapLongitude(map.offing.lon - port.lon) * Math.cos((port.lat * Math.PI) / 180)
  const north = map.offing.lat - port.lat
  const direction = (Math.round((Math.atan2(east, north) * 4) / Math.PI) + 8) % 8
  return { ...nearest, direction }
}

/** The least and most a chest holds for a captain of this level. */
export const treasureRange = (level: number): { min: number; max: number } =>
  TREASURE_VALUE.reduce<{ min: number; max: number }>(
    (range, each) => (level >= each.level ? each : range),
    TREASURE_VALUE[0],
  )

export const isDugOut = (dig: Dig): boolean => dig.days >= LAYERS.length

/** Driven off, the party goes back to the ship with what it could carry. */
export const isDigOver = (dig: Dig): boolean => isDugOut(dig) || dig.ambush?.held === false

/** Hands sent ashore out of a crew: at least one. */
export const partySize = (party: PartyId, sailors: number): number =>
  Math.min(sailors, Math.max(1, Math.round(sailors * PARTIES[party].share)))

/** Chance that pirates come on the next day of digging. */
export const ambushChance = (party: PartyId, days: number): number =>
  PARTIES[party].ambush[days] ?? 0

/** Chance to beat them off, better for a captain good at boarding. */
export const holdChance = (party: PartyId, boarding: number): number =>
  Math.min(HOLDS_CAP, PARTIES[party].holds * boarding)

const half = (amount: number): number => Math.floor(amount * (1 - AMBUSH_LOOT_LOSS))

export type Digger = {
  level: number
  relics: readonly RelicId[] | undefined
  /** Free room in the hold: goods past it are left out, and gold makes up for them. */
  holdSpace: number
  /** Sailors the ship can spare before she is short of hands. */
  spareHands: number
  boarding: number
}

/** One more day of digging: the next layer, and perhaps pirates drawn by the noise. */
export const digLayer = (map: TreasureMap, dig: Dig, digger: Digger): Dig => {
  if (isDigOver(dig)) return dig
  // The chest is settled by the map alone, and each day has its own luck, so nothing is gained by trying again.
  const range = treasureRange(digger.level)
  const worth = randomInt(createRng(map.seed + 17), range.min, range.max)
  const rng = createRng(map.seed + 7919 * (dig.days + 1))
  const isLast = dig.days === LAYERS.length - 1
  const layer = worth * (LAYERS[dig.days] ?? 0)
  const goods = dig.days === 1 ? buriedLot(layer, digger.holdSpace, rng) : undefined
  const relic = isLast ? rollRelic(digger.relics, rng) : undefined
  const gold = Math.round(layer - (goods ? goods.quantity * GOODS[goods.goodId].basePrice : 0))
  const dug: Dig = {
    party: dig.party,
    days: dig.days + 1,
    gold: dig.gold + gold,
    goods: goods ? [...dig.goods, goods] : dig.goods,
    ...(relic && { relic }),
  }
  if (rng() >= ambushChance(dig.party, dig.days)) return dug
  const held = rng() < holdChance(dig.party, digger.boarding)
  const toll = held ? AMBUSH_DEAD.held : AMBUSH_DEAD.beaten
  const dead = Math.min(Math.max(0, digger.spareHands), randomInt(rng, toll.min, toll.max))
  if (held) return { ...dug, ambush: { held, dead } }
  // The relic is small enough to carry off under a shirt.
  return {
    ...dug,
    gold: half(dug.gold),
    goods: dug.goods
      .map((lot) => ({ ...lot, quantity: half(lot.quantity) }))
      .filter(({ quantity }) => quantity > 0),
    ambush: { held, dead },
  }
}

const pick = <T>(rng: Rng, items: readonly T[]): T | undefined =>
  items[Math.floor(rng() * items.length)]

const buriedLot = (value: number, space: number, rng: Rng): Haul | undefined => {
  const goodId: GoodId = pick(rng, BURIED_GOODS) ?? BURIED_GOODS[0]
  const quantity = Math.min(Math.floor(value / GOODS[goodId].basePrice), Math.max(0, space))
  return quantity > 0 ? { goodId, quantity } : undefined
}

/** A seed of its own for the rare finds, so that they never disturb the world's other rolls. */
export const wonderSeed = (rngState: number, day: number): number =>
  (Math.imul(rngState ^ 0x7ea50e, 0x9e3779b1) + Math.imul(day, 0x85ebca6b)) >>> 0

/** Tries a few seeds, for the odd one that finds no fitting shore. */
export const findMap = (at: GeoPoint, seed: number, source: MapSource): TreasureMap | undefined => {
  for (let i = 0; i < 2; i++) {
    const map = drawMap(at, (seed + i * 104_729) >>> 0, source)
    if (map) return map
  }
  return undefined
}

/** A day under way: the quiet runs down, and then a map may turn up in wreckage or in a bottle. */
export const wonderDay = (
  wonders: Wonders,
  day: { at: GeoPoint; seed: number; salvaged: boolean },
): Wonders => {
  if (hasWonder(wonders)) return wonders
  const later = { ...wonders, seaDays: wonders.seaDays + 1 }
  if (!isWonderDue(later)) return later
  const rng = createRng(day.seed)
  const source: MapSource | undefined =
    day.salvaged && rng() < WRECK_MAP_CHANCE
      ? 'wreck'
      : rng() < bottleChance(later)
        ? 'bottle'
        : undefined
  const map = source && findMap(day.at, day.seed, source)
  return map ? { seaDays: 0, map } : later
}

/** What a pirate's cabin may hide once she is beaten. */
export const wonderSpoils = (wonders: Wonders, find: { at: GeoPoint; seed: number }): Wonders => {
  if (!isWonderDue(wonders) || createRng(find.seed)() >= PIRATE_MAP_CHANCE) return wonders
  const map = findMap(find.at, find.seed, 'pirate')
  return map ? { seaDays: 0, map } : wonders
}

/** What an old pilot in the tavern has for the captain: a map to sell, or a word about the one he holds. */
export type PilotOffer = { kind: 'map' | 'hint'; price: number }

const tens = (amount: number): number => Math.round(amount / 10) * 10

export const pilotOffer = (
  wonders: Wonders,
  tavern: { portId: PortId; day: number; level: number },
): PilotOffer | undefined => {
  const least = treasureRange(tavern.level).min
  if (wonders.map)
    return wonders.map.hinted ? undefined : { kind: 'hint', price: tens(least * PILOT_HINT_PRICE) }
  if (!isWonderDue(wonders)) return undefined
  const isIn =
    createRng(tavern.day * 6151 + PORT_IDS.indexOf(tavern.portId) * 92_821)() < PILOT_MAP_CHANCE
  return isIn ? { kind: 'map', price: tens(least * PILOT_MAP_PRICE) } : undefined
}
