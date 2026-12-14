/*
 * Balance bot for long voyages: the best trading circuit (2-4 ports, back to the
 * start) for each ship, region by region, in net ducats a day after wages,
 * upkeep, food and the expected cost of storms. Markets are at rest (target
 * stock) on every call, as if the captain gave them time to recover.
 *
 * The owner's rule: in every region the best circuit pays within ±20% a day of
 * the best European one for the same ship, and no region pays much more.
 */
import type { GoodId } from '../src/data/goods.ts'
import { PORTS, PORT_IDS, pricingAt, targetStock, tradedGoods, type PortId } from '../src/data/ports.ts'
import { SAILOR_WAGE } from '../src/data/crew.ts'
import { DAILY_UPKEEP_SHARE, FULL_REPAIR_SHARE, SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import {
  STORM_CARGO_CHANCE,
  STORM_CARGO_LOSS,
  STORM_HULL_DAMAGE,
  STORM_STURDINESS,
} from '../src/data/events.ts'
import { BARREL_PRICE, RATIONS_PER_BARREL, STORE_DAYS_FOR_FULL_CREW } from '../src/data/supplies.ts'
import { stormChance } from '../src/engine/events.ts'
import { unitPrice } from '../src/engine/market.ts'
import { TRADE_SPREAD } from '../src/engine/trade.ts'
import { travelDays } from '../src/engine/travel.ts'
import { fixAlong } from '../src/engine/voyage.ts'
import type { SeaPath } from '../src/engine/navigation.ts'
import { createGame, planVoyage, toPort } from '../src/state/game.ts'

/** Units bought per step while filling the hold. */
const LOT = 5

export type Leg = {
  from: PortId
  to: PortId
  days: number
  /** Trading profit of the best full hold, before running costs. */
  profit: number
  /** Expected storm losses (repairs, cargo overboard). */
  risk: number
  cargo: Partial<Record<GoodId, number>>
}

export type Circuit = {
  ports: PortId[]
  days: number
  /** Net ducats a day after running costs and risk. */
  perDay: number
}

const paths = new Map<string, SeaPath | undefined>()
export const seaPath = (from: PortId, to: PortId): SeaPath | undefined => {
  const key = `${from}>${to}`
  if (!paths.has(key)) {
    const game = createGame(1)
    paths.set(key, planVoyage({ ...game, location: toPort(from) }, toPort(to))?.path)
  }
  return paths.get(key)
}

/** Best full hold from one port to the next, unit lot by lot, both markets at rest. */
export const bestCargo = (
  from: PortId,
  to: PortId,
  hold: number,
): { profit: number; value: number; cargo: Partial<Record<GoodId, number>> } => {
  const bought: Partial<Record<GoodId, number>> = {}
  let profit = 0
  let value = 0
  for (let units = 0; units + LOT <= hold; units += LOT) {
    let best: GoodId | undefined
    let bestGain = 0
    let bestCost = 0
    for (const goodId of tradedGoods(from)) {
      const k = bought[goodId] ?? 0
      const stock = targetStock(from, goodId) - k - LOT
      if (stock < 1) continue
      const cost = unitPrice(goodId, stock, pricingAt(from, goodId)) * LOT
      const sale =
        unitPrice(goodId, targetStock(to, goodId) + k + LOT, pricingAt(to, goodId)) *
        LOT *
        (1 - TRADE_SPREAD)
      if (sale - cost > bestGain) {
        bestGain = sale - cost
        best = goodId
        bestCost = cost
      }
    }
    if (!best) break
    bought[best] = (bought[best] ?? 0) + LOT
    profit += bestGain
    value += bestCost
  }
  return { profit, value, cargo: bought }
}

const sturdiness = (hull: number): number => {
  let factor: number = STORM_STURDINESS[0].factor
  for (const step of STORM_STURDINESS) if (hull >= step.hull) factor = step.factor
  return factor
}

const middle = (range: { min: number; max: number }): number => (range.min + range.max) / 2

/** Expected storms on a passage for this ship, day by day along the path. */
export const expectedStorms = (path: SeaPath, days: number, type: ShipTypeId): number => {
  let storms = 0
  for (let day = 0; day < days; day++)
    storms += stormChance(fixAlong(path, ((day + 0.5) / days) * path.distance).at, type)
  return storms
}

export const legFor = (from: PortId, to: PortId, type: ShipTypeId): Leg | undefined => {
  const path = seaPath(from, to)
  if (!path) return undefined
  const ship = SHIP_TYPES[type]
  const days = travelDays(path.distance, ship.speed)
  const { profit, value, cargo } = bestCargo(from, to, ship.hold)
  const stormCost =
    middle(STORM_HULL_DAMAGE) * sturdiness(ship.hull) * ship.price * FULL_REPAIR_SHARE +
    STORM_CARGO_CHANCE * middle(STORM_CARGO_LOSS) * (value + profit)
  return { from, to, days, profit, risk: expectedStorms(path, days, type) * stormCost, cargo }
}

/** Wages for the least crew, upkeep and food, a day. */
export const runningCost = (type: ShipTypeId): number => {
  const { crew, price } = SHIP_TYPES[type]
  return crew.min * (SAILOR_WAGE + BARREL_PRICE / RATIONS_PER_BARREL) + price * DAILY_UPKEEP_SHARE
}

export const regionKey = (ports: readonly PortId[]): string =>
  [...new Set(ports.map((portId) => PORTS[portId].region))].sort().join('+')

/**
 * Best circuit of 2 to `maxLegs` ports for each region key (the set of regions
 * it calls at, or any other `keysOf`), out of the given legs. A leg longer than
 * the stores is skipped.
 */
export const bestCircuits = (
  legs: readonly Leg[],
  dailyCost: number,
  {
    maxLegs = 4,
    storeDays = STORE_DAYS_FOR_FULL_CREW,
    keysOf = (ports: readonly PortId[]): readonly string[] => [regionKey(ports)],
  } = {},
): Map<string, Circuit> => {
  const from = new Map<PortId, Leg[]>()
  for (const leg of legs) if (leg.days <= storeDays) from.set(leg.from, [...(from.get(leg.from) ?? []), leg])
  const best = new Map<string, Circuit>()
  const walk = (route: Leg[]): void => {
    const start = route[0]?.from
    const last = route.at(-1)
    if (!start || !last) return
    if (last.to === start) {
      const days = route.reduce((sum, leg) => sum + leg.days, 0)
      const net = route.reduce((sum, leg) => sum + leg.profit - leg.risk, 0) - dailyCost * days
      const ports = route.map((leg) => leg.from)
      for (const key of keysOf(ports))
        if ((best.get(key)?.perDay ?? -Infinity) < net / days) best.set(key, { ports, days, perDay: net / days })
      return
    }
    if (route.length === maxLegs) return
    const visited = new Set(route.map((leg) => leg.from))
    for (const next of from.get(last.to) ?? [])
      if (next.to === start || !visited.has(next.to)) walk([...route, next])
  }
  for (const leg of legs) if (leg.days <= storeDays) walk([leg])
  return best
}

export type Verdict = { key: string; perDay: number; ratio: number; ok: boolean }

/** Each region key against the best all-European circuit: within ±`band`? */
export const balanceVerdict = (circuits: Map<string, Circuit>, band = 0.2): Verdict[] => {
  const europe = circuits.get('europe')?.perDay ?? 0
  return [...circuits.entries()].map(([key, circuit]) => {
    const ratio = europe > 0 ? circuit.perDay / europe : 0
    return { key, perDay: circuit.perDay, ratio, ok: Math.abs(ratio - 1) <= band }
  })
}

/** Every leg between the given ports for one ship. Pathfinding is the slow part, cached. */
export const allLegs = (type: ShipTypeId, ports: readonly PortId[] = PORT_IDS): Leg[] =>
  ports.flatMap((from) =>
    ports.flatMap((to) => {
      if (from === to) return []
      const leg = legFor(from, to, type)
      return leg ? [leg] : []
    }),
  )
