import { it } from 'vitest'
import { runningCost } from './circuits.ts'
import type { GoodId } from '../src/data/goods.ts'
import {
  OPEN_PORT_IDS,
  PORTS,
  pricingAt,
  targetStock,
  tradedGoods,
  type PortId,
} from '../src/data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import {
  WORKSHOPS,
  WORKSHOP_IDS,
  rebuildPrice,
  warehouseLevel,
  workshopAtLevel,
  type Workshop,
  type WorkshopId,
} from '../src/data/workshops.ts'
import { MAX_DAILY_RECOVERY, MIN_DAILY_RECOVERY, unitPrice } from '../src/engine/market.ts'
import { seaMiles } from '../src/engine/passengers.ts'
import { TRADE_SPREAD } from '../src/engine/trade.ts'
import { travelDays } from '../src/engine/travel.ts'

// What each workshop adds to a year of good trading with one ship, and how long it pays back.
// For every loop of 2 to LEGS ports it sails a year round and round, filling the hold with the
// best cargo for the next port, and compares the best loop with the workshop and without it.
// No storms, pirates, spoiled cargo or shortages: real income is lower with and without alike.
// npx vitest run --config sim/vitest.config.ts sim/workshops.sim.ts --silent=false
//   SHIPS=caravel,fluyt WORKS=brewery,bakery LEVELS=1,3 LEGS=3 DAYS=360
const SHIPS = (process.env.SHIPS ?? 'caravel,fluyt').split(',') as ShipTypeId[]
const IDS = (process.env.WORKS?.split(',') ?? WORKSHOP_IDS) as WorkshopId[]
const LEVELS = (process.env.LEVELS ?? '1,3').split(',').map(Number)
const LEGS = Number(process.env.LEGS ?? 3)
const DAYS = Number(process.env.DAYS ?? 360)
/** Length of the first trial that sorts out poor loops. */
const SHORT_DAYS = 90
const BUSY = [0.25, 0.5, 0.75, 1]
/** Units bought or sold per step. */
const LOT = 5

const RECOVERY = (MIN_DAILY_RECOVERY + MAX_DAILY_RECOVERY) / 2

type Stock = { units: number; day: number }

/** Markets of the loop's ports, each drifting back to its target between calls. */
const openMarkets = () => {
  const stocks = new Map<string, Stock>()
  const at = (port: PortId, good: GoodId, day: number): number => {
    const target = targetStock(port, good)
    const last = stocks.get(`${port}/${good}`)
    return last ? target + (last.units - target) * (1 - RECOVERY) ** (day - last.day) : target
  }
  const price = (port: PortId, good: GoodId, units: number): number =>
    unitPrice(good, Math.max(1, units), pricingAt(port, good))
  return {
    /** What `LOT` more units cost there, `taken` already counted. */
    cost: (port: PortId, good: GoodId, day: number, taken: number): number => {
      const left = at(port, good, day) - taken - LOT
      return left < 1 ? Infinity : price(port, good, left) * LOT
    },
    gain: (port: PortId, good: GoodId, day: number, given: number): number =>
      price(port, good, at(port, good, day) + given + LOT) * LOT * (1 - TRADE_SPREAD),
    move: (port: PortId, good: GoodId, day: number, units: number): void => {
      stocks.set(`${port}/${good}`, { units: at(port, good, day) + units, day })
    },
  }
}

const days = (from: PortId, to: PortId, type: ShipTypeId): number =>
  travelDays(seaMiles(from, to) ?? 1e9, SHIP_TYPES[type].speed)

/** Ducats a day from sailing this loop for a year, with a workshop in its first port or none. */
const sailLoop = (
  loop: readonly PortId[],
  type: ShipTypeId,
  workshop: Workshop | undefined,
  capacity: number,
  /** How busy the captain keeps the workshop, 0-1: less work, less hold taken from trade. */
  busy = 1,
  until = DAYS,
): number => {
  const markets = openMarkets()
  const { hold } = SHIP_TYPES[type]
  const legs = loop.map((port, i) => days(port, loop[(i + 1) % loop.length] ?? port, type))
  const round = legs.reduce((sum, leg) => sum + leg, 0)
  const cargo = new Map<GoodId, number>()
  /** Raw goods in the hold bound for the workshop, not for sale on the way. */
  const supplies = new Map<GoodId, number>()
  const store = new Map<GoodId, number>()
  const held = (of: Map<GoodId, number>) => [...of.values()].reduce((sum, units) => sum + units, 0)
  const add = (to: Map<GoodId, number>, good: GoodId, units: number) =>
    to.set(good, (to.get(good) ?? 0) + units)
  let gold = 0
  let day = 0
  let worked = 0

  const work = () => {
    if (!workshop) return
    for (; worked < day; worked++) {
      const room = capacity - held(store)
      const made = Math.min(
        workshop.outputPerDay,
        ...workshop.inputs.map((input) => (store.get(input.goodId) ?? 0) / input.perOutput),
      )
      const growth = 1 - workshop.inputs.reduce((sum, input) => sum + input.perOutput, 0)
      const fits = growth > 0 ? Math.min(made, room / growth) : made
      for (const input of workshop.inputs) add(store, input.goodId, -fits * input.perOutput)
      add(store, workshop.output, fits)
    }
  }

  /** What the output brings per unit at the ports of the loop, one round's work sold. */
  const fetches = (): number => {
    if (!workshop) return 0
    const each = (workshop.outputPerDay * round * busy) / 2
    const best = Math.max(...loop.slice(1).map((port) => markets.gain(port, workshop.output, day, each)))
    return best / LOT
  }

  while (day < until) {
    for (const [i, port] of loop.entries()) {
      work()
      const next = loop[(i + 1) % loop.length] ?? port
      const home = workshop !== undefined && i === 0
      // unload: inputs go to the workshop, the rest to the market while a later port is no better
      if (home)
        for (const [good, units] of supplies) {
          const stored = Math.min(units, Math.max(0, capacity - held(store)))
          add(store, good, stored)
          add(cargo, good, units - stored)
          supplies.set(good, 0)
        }
      for (const good of cargo.keys()) {
        const isLast = i === 0
        for (let sold = 0; (cargo.get(good) ?? 0) >= LOT; sold += LOT) {
          const here = markets.gain(port, good, day, 0)
          const later = loop
            .slice(i + 1)
            .map((other) => markets.gain(other, good, day, (cargo.get(good) ?? 0) - LOT))
          if (good === workshop?.output && !isLast && Math.max(0, ...later) > here) break
          gold += here
          markets.move(port, good, day, LOT)
          add(cargo, good, -LOT)
        }
      }
      const total = fetches()
      /** What one more lot of raw goods for the workshop would gain, bought in this port. */
      const rawLot = (input: Workshop['inputs'][number]): number => {
        if (!workshop || !tradedGoods(port).includes(input.goodId)) return 0
        const need = Math.min(workshop.outputPerDay * input.perOutput * round * 1.1 * busy, capacity * 0.8)
        const coming = (store.get(input.goodId) ?? 0) + (supplies.get(input.goodId) ?? 0)
        if (coming >= need) return 0
        // it must be cheaper than the raw goods' share of the output
        const usual = (other: Workshop['inputs'][number]) =>
          unitPrice(
            other.goodId,
            targetStock(workshop.portId, other.goodId),
            pricingAt(workshop.portId, other.goodId),
          ) * other.perOutput
        const all = workshop.inputs.reduce((sum, other) => sum + usual(other), 0)
        const worth = (total * usual(input)) / all / input.perOutput
        return worth * LOT - markets.cost(port, input.goodId, day, 0)
      }
      if (home)
        for (const input of workshop.inputs)
          while (capacity - held(store) >= LOT && rawLot(input) > 0) {
            gold -= markets.cost(port, input.goodId, day, 0)
            markets.move(port, input.goodId, day, -LOT)
            add(store, input.goodId, LOT)
          }
      // the rest of the hold: whatever earns most per day of the way, bought here for the next
      // port or finished in the workshop for any port of the loop
      const goods = tradedGoods(port).filter((good) => tradedGoods(next).includes(good))
      const bought = new Map<GoodId, number>()
      const leg = legs[i] ?? 1
      const promised = new Map<PortId, number>()
      /** The port of the loop where one more lot of the finished good pays best for its way. */
      const finished = (): { port: PortId; aDay: number } | undefined => {
        if (!home || (store.get(workshop.output) ?? 0) < LOT) return undefined
        let best: { port: PortId; aDay: number } | undefined
        let away = 0
        for (const [j, other] of loop.slice(1).entries()) {
          away += legs[j] ?? 1
          const aDay =
            markets.gain(other, workshop.output, day + away, promised.get(other) ?? 0) / away
          if (aDay > (best?.aDay ?? 0)) best = { port: other, aDay }
        }
        return best
      }
      while (hold - held(cargo) - held(supplies) >= LOT) {
        let best: GoodId | undefined
        let bestGain = 0
        for (const good of goods) {
          const gain =
            markets.gain(next, good, day + leg, bought.get(good) ?? 0) - markets.cost(port, good, day, 0)
          if (gain > bestGain) {
            best = good
            bestGain = gain
          }
        }
        // raw goods ride home and then ride out again as the finished ones
        const raw = home
          ? undefined
          : workshop?.inputs
              .map((input) => ({ good: input.goodId, aDay: rawLot(input) / round }))
              .sort((a, b) => b.aDay - a.aDay)[0]
        if (raw && raw.aDay > bestGain / leg) {
          gold -= markets.cost(port, raw.good, day, 0)
          markets.move(port, raw.good, day, -LOT)
          add(supplies, raw.good, LOT)
          continue
        }
        const made = finished()
        if (made && made.aDay > bestGain / leg) {
          add(store, workshop!.output, -LOT)
          add(cargo, workshop!.output, LOT)
          promised.set(made.port, (promised.get(made.port) ?? 0) + LOT)
          continue
        }
        if (!best) break
        gold -= markets.cost(port, best, day, 0)
        markets.move(port, best, day, -LOT)
        add(cargo, best, LOT)
        add(bought, best, LOT)
      }
      day += leg
    }
  }
  return gold / day - runningCost(type)
}

/** Every loop of 2 to LEGS ports from `first`, or from anywhere, each once. */
const loopsFrom = (ports: readonly PortId[], first?: PortId): PortId[][] => {
  const loops: PortId[][] = []
  const walk = (route: PortId[]) => {
    if (route.length >= 2) loops.push(route)
    if (route.length === LEGS) return
    for (const port of ports)
      if (!route.includes(port) && (first || port > (route[0] ?? port))) walk([...route, port])
  }
  for (const port of first ? [first] : ports) walk([port])
  return loops
}

/** The best loop over a full trial: a short trial of every loop picks the few worth a long one. */
const bestOf = (loops: PortId[][], rate: (loop: PortId[], until: number) => number) => {
  const promising = loops
    .map((loop) => ({ loop, perDay: rate(loop, SHORT_DAYS) }))
    .sort((a, b) => b.perDay - a.perDay)
    .slice(0, 12)
  return promising
    .map(({ loop }) => ({ loop, perDay: rate(loop, DAYS) }))
    .reduce((best, each) => (each.perDay > best.perDay ? each : best))
}

it('what each workshop adds', () => {
  for (const type of SHIPS) {
    const without = new Map<string, number>()
    for (const id of IDS) {
      const { portId, price } = WORKSHOPS[id]
      const isEurope = PORTS[portId].region === 'europe'
      const ports = OPEN_PORT_IDS.filter((port) => (PORTS[port].region === 'europe') === isEurope).filter(
        (port) => isEurope || ['indian', 'farEast'].includes(PORTS[port].region),
      )
      const key = String(isEurope)
      if (!without.has(key))
        without.set(key, bestOf(loopsFrom(ports), (loop, until) => sailLoop(loop, type, undefined, 0, 1, until)).perDay)
      const plain = without.get(key) ?? 0
      // trading from the workshop's port anyway: what the workshop itself is worth
      const fromHome = bestOf(loopsFrom(ports, portId), (loop, until) => sailLoop(loop, type, undefined, 0, 1, until)).perDay
      for (const level of LEVELS) {
        const best = bestOf(loopsFrom(ports, portId), (loop, until) =>
          Math.max(
            ...BUSY.map((busy) =>
              sailLoop(loop, type, workshopAtLevel(id, level), warehouseLevel(level).capacity, busy, until),
            ),
          ),
        )
        const spent = price + (level > 1 ? rebuildPrice(id, 2) : 0) + (level > 2 ? rebuildPrice(id, 3) : 0)
        const adds = best.perDay - fromHome
        console.log(
          `${type.padEnd(8)} ${id.padEnd(14)} L${level}  from here ${Math.round(fromHome)} -> ${Math.round(best.perDay)}  adds ${Math.round(adds)}/day  pays back ${adds > 0 ? Math.round(spent / adds) : '-'} d  ${best.loop.join(' > ')} (best anywhere ${Math.round(plain)})`,
        )
      }
    }
  }
}, 6_000_000)
