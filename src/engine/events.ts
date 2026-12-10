import {
  FAIR_WIND_CHANCE,
  FAIR_WIND_RUN,
  SICKNESS_AFTER_DAYS,
  SICKNESS_MAX_CHANCE,
  SICKNESS_SHARE,
  SICKNESS_STEP,
  STORM_CARGO_CHANCE,
  STORM_CARGO_LOSS,
  STORM_CHANCE_NORTH,
  STORM_CHANCE_SOUTH,
  STORM_CREW_CHANCE,
  STORM_CREW_LOSS,
  STORM_HULL_DAMAGE,
  STORM_RUN,
  STORMY_LATITUDE,
  WRECK_CHANCE,
  WRECK_GOLD,
  WRECK_GOLD_CHANCE,
  WRECK_GOODS,
} from '../data/events.ts'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import type { GeoPoint } from '../data/map.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { layUp, type Crew } from './crew.ts'
import { randomInt, type Rng } from './rng.ts'
import type { OwnedShip } from './shipyard.ts'
import { addToLot, freeHoldSpace, removeFromLot, type Player } from './trade.ts'

export type GoodsLot = { goodId: GoodId; quantity: number }

/** Something that happened at sea, with what it did to the ship. */
export type SeaEvent =
  | { kind: 'storm'; hullLost: number; washedOverboard?: GoodsLot; sailorsLost?: number }
  | { kind: 'wreck'; found: GoodsLot }
  | { kind: 'wreck'; gold: number }
  | {
      kind: 'sickness'
      /** Sailors taken ill. */
      sick: number
      /** Of them, those treated from the medicine chests, and the chests opened. */
      treated?: number
      chestsUsed?: number
      /** Of them, those who died. */
      died?: number
      /** Days the survivors lie abed. */
      days?: number
    }
  | { kind: 'fair-wind' }

export type SeaEventKind = SeaEvent['kind']

/** Good luck that only helps: shown in passing, without stopping the voyage. */
export const isLuckyEvent = (event: SeaEvent): boolean =>
  event.kind === 'fair-wind' || event.kind === 'wreck'

/** What the sea has to work with on a day: where the ship is, who is aboard, what she carries. */
export type Voyager = {
  at: GeoPoint
  daysAtSea: number
  player: Player
  ship: OwnedShip
  crew: Crew
}

export const isStormyWaters = (at: GeoPoint): boolean => at.lat >= STORMY_LATITUDE && at.lon <= 27

export const stormChance = (at: GeoPoint): number =>
  isStormyWaters(at) ? STORM_CHANCE_NORTH : STORM_CHANCE_SOUTH

export const sicknessChance = (daysAtSea: number): number =>
  Math.min(SICKNESS_MAX_CHANCE, Math.max(0, daysAtSea - SICKNESS_AFTER_DAYS) * SICKNESS_STEP)

const between = (rng: Rng, range: { min: number; max: number }): number =>
  range.min + rng() * (range.max - range.min)

const goodsAboard = (player: Player): GoodId[] =>
  GOOD_IDS.filter((goodId) => player.cargo[goodId].quantity > 0)

const pick = <T>(rng: Rng, items: readonly T[]): T | undefined =>
  items[Math.floor(rng() * items.length)]

const storm = (voyager: Voyager, rng: Rng): SeaEvent => {
  const { ship, crew, player } = voyager
  const share = between(rng, STORM_HULL_DAMAGE) * (crew.navigator ? 0.5 : 1)
  const hullLost = Math.min(ship.hull - 1, Math.round(SHIP_TYPES[ship.type].hull * share))
  const crewCap = Math.ceil(crew.sailors / 10)
  const sailorsLost =
    crew.sailors > 0 && rng() < STORM_CREW_CHANCE
      ? Math.min(crewCap, randomInt(rng, STORM_CREW_LOSS.min, STORM_CREW_LOSS.max))
      : 0
  const lostHands = sailorsLost > 0 ? { sailorsLost } : {}
  const goodId = rng() < STORM_CARGO_CHANCE ? pick(rng, goodsAboard(player)) : undefined
  if (!goodId) return { kind: 'storm', hullLost, ...lostHands }
  const held = player.cargo[goodId].quantity
  const quantity = Math.max(1, Math.round(held * between(rng, STORM_CARGO_LOSS)))
  return { kind: 'storm', hullLost, washedOverboard: { goodId, quantity }, ...lostHands }
}

const wreck = (voyager: Voyager, rng: Rng): SeaEvent => {
  const space = freeHoldSpace(voyager.player)
  const goodId = pick(rng, GOOD_IDS)
  if (space <= 0 || !goodId || rng() < WRECK_GOLD_CHANCE)
    return { kind: 'wreck', gold: randomInt(rng, WRECK_GOLD.min, WRECK_GOLD.max) }
  const quantity = Math.min(space, randomInt(rng, WRECK_GOODS.min, WRECK_GOODS.max))
  return { kind: 'wreck', found: { goodId, quantity } }
}

const sickness = (voyager: Voyager, rng: Rng): SeaEvent | undefined => {
  const { sailors } = voyager.crew
  if (sailors === 0) return undefined
  return { kind: 'sickness', sick: Math.max(1, Math.round(sailors * between(rng, SICKNESS_SHARE))) }
}

/** Odds of the kind events against the usual, raised by the captain's skills. */
export type SeaLuck = { wreck: number; fairWind: number }

const PLAIN_LUCK: SeaLuck = { wreck: 1, fairWind: 1 }

/** At most one thing happens at sea on a day; most days nothing does. */
export const rollSeaEvent = (
  voyager: Voyager,
  rng: Rng,
  luck: SeaLuck = PLAIN_LUCK,
): SeaEvent | undefined => {
  const chances: [number, () => SeaEvent | undefined][] = [
    [stormChance(voyager.at), () => storm(voyager, rng)],
    [WRECK_CHANCE * luck.wreck, () => wreck(voyager, rng)],
    [sicknessChance(voyager.daysAtSea), () => sickness(voyager, rng)],
    [FAIR_WIND_CHANCE * luck.fairWind, () => ({ kind: 'fair-wind' })],
  ]
  let roll = rng()
  for (const [chance, happen] of chances) {
    if (roll < chance) return happen()
    roll -= chance
  }
  return undefined
}

/** The share of a day's run the ship makes the day after an event. */
export const runAfter = (event: SeaEvent | undefined): number => {
  if (event?.kind === 'storm') return STORM_RUN
  if (event?.kind === 'fair-wind') return FAIR_WIND_RUN
  return 1
}

export type Aftermath = { player: Player; ship: OwnedShip; crew: Crew }

/** What an event leaves behind: a battered hull, goods lost or found, sailors sick. */
export const applySeaEvent = (voyager: Aftermath, event: SeaEvent): Aftermath => {
  const { player, ship, crew } = voyager
  switch (event.kind) {
    case 'storm': {
      const battered = { ...ship, hull: Math.max(1, ship.hull - event.hullLost) }
      const thinned = { ...crew, sailors: Math.max(0, crew.sailors - (event.sailorsLost ?? 0)) }
      const lost = event.washedOverboard
      if (!lost) return { player, ship: battered, crew: thinned }
      const lot = removeFromLot(player.cargo[lost.goodId], lost.quantity)
      return {
        player: { ...player, cargo: { ...player.cargo, [lost.goodId]: lot } },
        ship: battered,
        crew: thinned,
      }
    }
    case 'wreck': {
      if ('gold' in event)
        return { player: { ...player, gold: player.gold + event.gold }, ship, crew }
      const { goodId, quantity } = event.found
      const lot = addToLot(player.cargo[goodId], quantity, 0)
      return { player: { ...player, cargo: { ...player.cargo, [goodId]: lot } }, ship, crew }
    }
    case 'sickness': {
      const died = event.died ?? event.sick
      const thinned = { ...crew, sailors: Math.max(0, crew.sailors - died) }
      return {
        player,
        ship,
        crew: layUp(thinned, Math.min(thinned.sailors, event.sick - died), event.days ?? 0),
      }
    }
    case 'fair-wind':
      return voyager
  }
}
