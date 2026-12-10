import { OFFICER_ROLES } from '../data/crew.ts'
import type { PortId } from '../data/ports.ts'
import type { ShipTypeId } from '../data/ships.ts'
import {
  barrelCapacity,
  barrelPrice,
  HUNGER_LOSS_SHARE,
  RATIONS_PER_BARREL,
} from '../data/supplies.ts'
import type { Crew } from './crew.ts'
import type { Player } from './trade.ts'

/** What the ship carries for the crew, apart from the hold. */
export type Stores = {
  /** Rations of food: one feeds one hand for one day; a barrel holds ten. */
  provisions: number
}

export type StoresError = 'invalid-quantity' | 'store-full' | 'not-enough-gold'

export type StoresResult =
  | { ok: true; player: Player; stores: Stores; total: number }
  | { ok: false; error: StoresError }

/** Mouths to feed: every sailor and every officer. */
export const mouthsOf = (crew: Crew): number =>
  crew.sailors + OFFICER_ROLES.filter((role) => crew[role]).length

/** Rations the ship's store room holds. */
export const rationCapacity = (type: ShipTypeId): number =>
  barrelCapacity(type) * RATIONS_PER_BARREL

/** Whole days the food lasts for this crew; a ship with nobody aboard never runs short. */
export const foodDays = (stores: Stores, crew: Crew): number => {
  const mouths = mouthsOf(crew)
  return mouths === 0 ? Infinity : Math.floor(stores.provisions / mouths)
}

/** Barrels aboard, counting a started one as a barrel. */
export const barrelsAboard = (stores: Stores): number =>
  Math.ceil(stores.provisions / RATIONS_PER_BARREL)

/** Whole barrels that still fit in the store room. */
export const barrelsToFill = (stores: Stores, type: ShipTypeId): number =>
  Math.max(0, Math.floor((rationCapacity(type) - stores.provisions) / RATIONS_PER_BARREL))

/** Stores with food for this many days for this crew, as far as the store room holds. */
export const storesFor = (crew: Crew, type: ShipTypeId, days: number): Stores => ({
  provisions: Math.min(rationCapacity(type), mouthsOf(crew) * days),
})

/** At least this many days of food aboard: what a broke captain is given in port. */
export const atLeastFood = (
  stores: Stores,
  crew: Crew,
  type: ShipTypeId,
  days: number,
): Stores => ({
  ...stores,
  provisions: Math.max(stores.provisions, storesFor(crew, type, days).provisions),
})

/** Food beyond a smaller ship's store room is sold back at the price paid. */
export const fitStores = (
  stores: Stores,
  type: ShipTypeId,
  portId: PortId,
): { stores: Stores; refund: number } => {
  const extra = Math.max(0, stores.provisions - rationCapacity(type))
  const refund = Math.floor((extra / RATIONS_PER_BARREL) * barrelPrice(portId))
  return { stores: { ...stores, provisions: stores.provisions - extra }, refund }
}

/** Buys barrels of provisions in port, as many as asked if purse and store room allow. */
export const buyProvisions = (
  player: Player,
  stores: Stores,
  type: ShipTypeId,
  portId: PortId,
  barrels: number,
): StoresResult => {
  if (!Number.isInteger(barrels) || barrels <= 0) return { ok: false, error: 'invalid-quantity' }
  if (barrels > barrelsToFill(stores, type)) return { ok: false, error: 'store-full' }
  const total = barrels * barrelPrice(portId)
  if (total > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - total },
    stores: { ...stores, provisions: stores.provisions + barrels * RATIONS_PER_BARREL },
    total,
  }
}

/** Barrels to fill the store room, or as many as the purse can pay for. */
export const affordableBarrels = (
  player: Player,
  stores: Stores,
  type: ShipTypeId,
  portId: PortId,
): number => Math.min(barrelsToFill(stores, type), Math.floor(player.gold / barrelPrice(portId)))

export type MealDay = { stores: Stores; crew: Crew; starved: number }

/**
 * A day at sea: every hand eats a ration. When the barrels run dry, a share
 * of the sailors is lost to hunger that day (at least one).
 */
export const eatDay = (stores: Stores, crew: Crew): MealDay => {
  const mouths = mouthsOf(crew)
  if (stores.provisions >= mouths)
    return { stores: { ...stores, provisions: stores.provisions - mouths }, crew, starved: 0 }
  const starved = Math.min(crew.sailors, Math.max(1, Math.ceil(crew.sailors * HUNGER_LOSS_SHARE)))
  return {
    stores: { ...stores, provisions: 0 },
    crew: { ...crew, sailors: crew.sailors - starved },
    starved,
  }
}
