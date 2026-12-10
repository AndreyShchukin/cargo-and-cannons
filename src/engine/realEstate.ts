import { townSize, type Towns } from './towns.ts'
import {
  HOUSE_PRICES,
  MANORS,
  MANOR_PRICE,
  MAX_HOUSES_PER_PORT,
  houseRent,
  manorYield,
} from '../data/realEstate.ts'
import type { PortId } from '../data/ports.ts'
import { PORT_IDS } from '../data/ports.ts'
import { PORT_STATE } from '../data/states.ts'
import type { GoodId } from '../data/goods.ts'
import { isFriendly, isHostile, type Reputation } from './reputation.ts'
import { addToLot, totalUnits, type Player } from './trade.ts'
import { warehouseCapacityIn, type Estate } from './production.ts'

/** What the player owns in one town besides the warehouse and workshops. */
export type Holding = {
  /** Rented houses, up to MAX_HOUSES_PER_PORT. */
  houses: number
  /** Whether the land near the port is the player's. */
  hasManor: boolean
  /** Rent gathered by the town's clerk and waiting for the player. */
  till: number
}

/** Holdings by town; a town missing here holds nothing of the player's. */
export type Holdings = Partial<Record<PortId, Holding>>

export type PropertyError =
  | 'max-houses'
  | 'already-owned'
  | 'not-trusted'
  | 'not-friendly'
  | 'no-warehouse'
  | 'not-enough-gold'

export type PropertyResult<E> =
  | { ok: true; estate: Estate; player: Player }
  | { ok: false; error: E }

const EMPTY: Holding = { houses: 0, hasManor: false, till: 0 }

export const holdingIn = (estate: Estate, portId: PortId): Holding =>
  estate.holdings?.[portId] ?? EMPTY

const withHolding = (estate: Estate, portId: PortId, holding: Holding): Estate => ({
  ...estate,
  holdings: { ...estate.holdings, [portId]: holding },
})

type PropertyOrder = {
  estate: Estate
  player: Player
  portId: PortId
  reputation: Reputation
}

/** Buys one more rented house in this town; a hostile country sells the player nothing. */
export const buyHouse = (order: PropertyOrder): PropertyResult<PropertyError> => {
  const { estate, player, portId, reputation } = order
  const holding = holdingIn(estate, portId)
  if (holding.houses >= MAX_HOUSES_PER_PORT) return { ok: false, error: 'max-houses' }
  if (isHostile(reputation, PORT_STATE[portId])) return { ok: false, error: 'not-trusted' }
  const price = HOUSE_PRICES[portId]
  if (price > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    estate: withHolding(estate, portId, { ...holding, houses: holding.houses + 1 }),
    player: { ...player, gold: player.gold - price },
  }
}

/**
 * Buys the land near this port. Only a friend of the country may own land,
 * and the harvest needs a warehouse in the port to go to.
 */
export const buyManor = (order: PropertyOrder): PropertyResult<PropertyError> => {
  const { estate, player, portId, reputation } = order
  const holding = holdingIn(estate, portId)
  if (holding.hasManor) return { ok: false, error: 'already-owned' }
  if (!isFriendly(reputation, PORT_STATE[portId])) return { ok: false, error: 'not-friendly' }
  if (!estate.warehouses[portId]) return { ok: false, error: 'no-warehouse' }
  if (MANOR_PRICE > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    estate: withHolding(estate, portId, { ...holding, hasManor: true }),
    player: { ...player, gold: player.gold - MANOR_PRICE },
  }
}

/** Takes the rent waiting in this town into the purse. */
export const collectRent = (
  estate: Estate,
  player: Player,
  portId: PortId,
): { estate: Estate; player: Player; collected: number } => {
  const holding = holdingIn(estate, portId)
  if (holding.till === 0) return { estate, player, collected: 0 }
  return {
    estate: withHolding(estate, portId, { ...holding, till: 0 }),
    player: { ...player, gold: player.gold + holding.till },
    collected: holding.till,
  }
}

/** Ducats a day all the player's houses bring in. */
export const dailyRent = (estate: Estate, towns?: Towns): number =>
  PORT_IDS.reduce(
    (sum, portId) => sum + holdingIn(estate, portId).houses * rentIn(estate, portId, towns),
    0,
  )

/** One house's rent a day in this town: bigger towns pay more, and so does a skilled landlord. */
export const rentIn = (estate: Estate, portId: PortId, towns?: Towns): number =>
  Math.round(houseRent(portId, townSize(towns, portId)) * (estate.perks?.rentFactor ?? 1))

/** Raw goods each manor sent to its warehouse on one day. */
export type HarvestReport = Partial<Record<PortId, { good: GoodId; units: number }>>

/**
 * One day for the player's houses and land: rent goes to each town's till,
 * and each manor sends its harvest to the warehouse, as far as there is room.
 */
export const tendHoldings = (
  estate: Estate,
  towns?: Towns,
): { estate: Estate; harvest: HarvestReport } => {
  if (!estate.holdings) return { estate, harvest: {} }
  let next = estate
  const harvest: HarvestReport = {}
  for (const portId of PORT_IDS) {
    const holding = estate.holdings[portId]
    if (!holding) continue
    const till = holding.till + holding.houses * rentIn(estate, portId, towns)
    next = withHolding(next, portId, { ...holding, till })
    const warehouse = next.warehouses[portId]
    if (!holding.hasManor || !warehouse) continue
    const room = Math.max(0, warehouseCapacityIn(next, portId) - totalUnits(warehouse))
    const units = Math.min(manorYield(portId), room)
    if (units === 0) continue
    const { good } = MANORS[portId]
    // The harvest costs nothing to buy, so it lowers the lot's average cost.
    next = {
      ...next,
      warehouses: {
        ...next.warehouses,
        [portId]: { ...warehouse, [good]: addToLot(warehouse[good], units, 0) },
      },
    }
    harvest[portId] = { good, units }
  }
  return { estate: next, harvest }
}
