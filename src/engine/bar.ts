import {
  DAMP_CHANCE,
  LOT_UNITS,
  LOT_WORTH,
  OFFER_CHANCE,
  OFFER_DAYS,
  OFFER_KINDS,
  TIP_AHEAD,
  WAGER_STAKES,
  type OfferKind,
} from '../data/bar.ts'
import { GOODS, type GoodId } from '../data/goods.ts'
import { PORT_IDS, PORTS, type PortId } from '../data/ports.ts'
import { MAX_DAILY_RECOVERY, MIN_DAILY_RECOVERY } from './market.ts'
import { createRng } from './rng.ts'
import { isGlut, shortageOn, type Shortage, type Towns } from './towns.ts'

/** A shortage the captain paid to hear of before it starts. */
export type Tip = { portId: PortId; goodId: GoodId; from: number; until: number }

/** Money down that the ship will lie in `portId` on day `by` at the latest. */
export type Wager = { portId: PortId; by: number; stake: number; win: number }

/** The captain's dealings at the bar. */
export type BarBook = {
  /** Offers already taken, newest last, so none can be taken twice. */
  taken: readonly string[]
  tips: readonly Tip[]
  wager?: Wager
}

export const NO_BAR_BOOK: BarBook = { taken: [], tips: [] }

/** Who sits in the guest's seat: fixed for the port and its three days. */
export type Seat = {
  id: string
  /** The last day the offer stands. */
  until: number
  /** What he would rather talk of, then what he falls back on when there is nothing of the kind. */
  kinds: readonly OfferKind[]
  seed: number
}

export const seatOn = (portId: PortId, day: number): Seat | undefined => {
  const index = PORT_IDS.indexOf(portId)
  // Ports change guests on different days.
  const turn = Math.floor((day + index) / OFFER_DAYS)
  const seed = turn * 5471 + index * 77_773 + 11
  const random = createRng(seed)
  if (random() >= OFFER_CHANCE) return undefined
  const first = Math.floor(random() * OFFER_KINDS.length)
  return {
    id: `${portId}:${turn}`,
    until: (turn + 1) * OFFER_DAYS - index - 1,
    kinds: OFFER_KINDS.map((_, i) => OFFER_KINDS[(first + i) % OFFER_KINDS.length] ?? 'tip'),
    seed,
  }
}

/** The same shuffle for the seat's whole stay, whatever else has changed meanwhile. */
export const shuffledPorts = (ports: readonly PortId[], seed: number): PortId[] =>
  ports
    .map((portId) => ({ portId, key: createRng(seed + PORT_IDS.indexOf(portId) * 131)() }))
    .sort((a, b) => a.key - b.key)
    .map(({ portId }) => portId)

/**
 * The next shortage to start in a town, foretold: starts are rolled from the
 * day alone, and none starts while another event still runs there.
 */
export const comingShortage = (
  towns: Towns | undefined,
  portId: PortId,
  today: number,
): Tip | undefined => {
  let running: Shortage | undefined = towns?.[portId]?.shortage
  for (let day = today + 1; day <= today + TIP_AHEAD.max; day++) {
    if (running && day < running.until) continue
    running = shortageOn(portId, day)
    if (running && !isGlut(running) && day >= today + TIP_AHEAD.min)
      return { portId, goodId: running.good, from: day, until: running.until }
  }
  return undefined
}

const DAILY_RECOVERY = (MIN_DAILY_RECOVERY + MAX_DAILY_RECOVERY) / 2

/** Where a stock will be after some days of drifting to its target at the usual pace. */
export const stockAfter = (stock: number, target: number, days: number): number =>
  target + (stock - target) * (1 - DAILY_RECOVERY) ** Math.max(0, days)

export const stakeFor = (level: number): number =>
  WAGER_STAKES.find((step) => level >= step.level)?.stake ?? WAGER_STAKES[3].stake

export type LotGoods = { goodId: GoodId; units: number; isDamp: boolean }

/** Goods someone sells past the market: always of what the town itself makes. */
export const lotOf = (portId: PortId, seed: number, level: number): LotGoods | undefined => {
  const random = createRng(seed + 7)
  const makes = PORTS[portId].produces
  const goodId = makes[Math.floor(random() * makes.length)]
  if (!goodId) return undefined
  const worth = LOT_WORTH * (1 + Math.floor(level / 10))
  const share = 0.7 + random() * 0.3
  const units = Math.round((worth * share) / GOODS[goodId].basePrice)
  return {
    goodId,
    units: Math.min(LOT_UNITS.max, Math.max(LOT_UNITS.min, units)),
    isDamp: random() < DAMP_CHANCE,
  }
}
