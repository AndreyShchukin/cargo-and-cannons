import { SURGEON_DAYS_CUT, SURGEON_DEATH_CUT } from '../data/crew.ts'
import type { PortId } from '../data/ports.ts'
import type { ShipTypeId } from '../data/ships.ts'
import {
  barrelCapacity,
  usualBarrels,
  barrelPrice,
  CHARGE_PRICE,
  chargeCapacity,
  CHARGES_PER_CANNON,
  OLD_SAVE_CHARGES_PER_CANNON,
  DEATH_SHARE_TREATED,
  DEATH_SHARE_UNTREATED,
  HUNGER_LOSS_SHARE,
  MEDICINE_PRICE,
  medicineCapacity,
  PATIENTS_PER_CHEST,
  RATIONS_PER_BARREL,
  SICK_DAYS_TREATED,
  SICK_DAYS_UNTREATED,
} from '../data/supplies.ts'
import { cookFactor, officersAboard, sickCount, type Crew } from './crew.ts'
import type { Player } from './trade.ts'

/** What the ship carries for the crew, apart from the hold. */
export type Stores = {
  /** Rations of food: one feeds one hand for one day; a barrel holds ten. */
  provisions: number
  /** Chests of medicine; absent in saves from before medicine was kept. */
  medicine?: number
  /** Charges of powder and shot; absent in saves from before they were counted. */
  charges?: number
}

export type StoresError = 'invalid-quantity' | 'store-full' | 'not-enough-gold'

export type StoresResult =
  | { ok: true; player: Player; stores: Stores; total: number }
  | { ok: false; error: StoresError }

/** Mouths to feed: every sailor and every officer. */
export const mouthsOf = (crew: Crew): number =>
  crew.sailors + sickCount(crew) + officersAboard(crew).length

/** Rations the crew eats in a day: one a mouth, less what the cook and a careful purser save. */
export const rationsADay = (crew: Crew, rationFactor = 1): number => {
  const mouths = mouthsOf(crew)
  return Math.min(mouths, Math.max(1, Math.round(mouths * rationFactor * cookFactor(crew))))
}

/** Rations the ship's store room holds. */
export const rationCapacity = (type: ShipTypeId): number =>
  barrelCapacity(type) * RATIONS_PER_BARREL

/** Whole days the food lasts for this crew; a ship with nobody aboard never runs short. */
export const foodDays = (stores: Stores, crew: Crew, rationFactor = 1): number => {
  const eaten = rationsADay(crew, rationFactor)
  return eaten === 0 ? Infinity : Math.floor(stores.provisions / eaten)
}

/** Barrels aboard, counting a started one as a barrel. */
export const barrelsAboard = (stores: Stores): number =>
  Math.ceil(stores.provisions / RATIONS_PER_BARREL)

/** Whole barrels that still fit in the store room. */
export const barrelsToFill = (stores: Stores, type: ShipTypeId): number =>
  Math.max(0, Math.floor((rationCapacity(type) - stores.provisions) / RATIONS_PER_BARREL))

/** Whole barrels "top up" buys: up to the usual days of food, never past the store room. */
export const barrelsToTopUp = (stores: Stores, type: ShipTypeId): number =>
  Math.min(
    barrelsToFill(stores, type),
    Math.max(0, Math.floor((usualBarrels(type) * RATIONS_PER_BARREL - stores.provisions) / RATIONS_PER_BARREL)),
  )

/** Stores with food for this many days for this crew, as far as the store room holds. */
export const storesFor = (crew: Crew, type: ShipTypeId, days: number): Stores => ({
  provisions: Math.min(rationCapacity(type), mouthsOf(crew) * days),
})

/** Charges aboard; an old save without the count has ten for every cannon mounted. */
export const chargesOf = (stores: Stores, cannons: number): number =>
  stores.charges ?? cannons * OLD_SAVE_CHARGES_PER_CANNON

/** Charges "fill up" buys: twenty a cannon mounted, as far as the store room holds. */
export const chargesToFill = (stores: Stores, type: ShipTypeId, cannons: number): number =>
  Math.max(
    0,
    Math.min(chargeCapacity(type), cannons * CHARGES_PER_CANNON) - chargesOf(stores, cannons),
  )

/** Buys charges in port, up to the store room's room. */
export const buyCharges = (
  player: Player,
  stores: Stores,
  type: ShipTypeId,
  cannons: number,
  charges: number,
): StoresResult => {
  if (!Number.isInteger(charges) || charges <= 0) return { ok: false, error: 'invalid-quantity' }
  const aboard = chargesOf(stores, cannons)
  if (aboard + charges > chargeCapacity(type)) return { ok: false, error: 'store-full' }
  const total = charges * CHARGE_PRICE
  if (total > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - total },
    stores: { ...stores, charges: aboard + charges },
    total,
  }
}

/** Charges spent in battle are gone; charges taken from a prize go in, as far as they fit. */
export const withCharges = (
  stores: Stores,
  type: ShipTypeId,
  cannons: number,
  change: number,
): Stores => ({
  ...stores,
  charges: Math.max(0, Math.min(chargeCapacity(type), chargesOf(stores, cannons) + change)),
})

/** Chests of medicine aboard. */
export const medicineOf = (stores: Stores): number => stores.medicine ?? 0

/** Chests that still fit in the store room. */
export const chestsToFill = (stores: Stores, type: ShipTypeId): number =>
  Math.max(0, medicineCapacity(type) - medicineOf(stores))

/** Buys chests of medicine in port. */
export const buyMedicine = (
  player: Player,
  stores: Stores,
  type: ShipTypeId,
  chests: number,
): StoresResult => {
  if (!Number.isInteger(chests) || chests <= 0) return { ok: false, error: 'invalid-quantity' }
  if (chests > chestsToFill(stores, type)) return { ok: false, error: 'store-full' }
  const total = chests * MEDICINE_PRICE
  if (total > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    player: { ...player, gold: player.gold - total },
    stores: { ...stores, medicine: medicineOf(stores) + chests },
    total,
  }
}

/** Chests to fill the store room, or as many as this much gold pays for. */
export const affordableChests = (gold: number, stores: Stores, type: ShipTypeId): number =>
  Math.min(chestsToFill(stores, type), Math.floor(gold / MEDICINE_PRICE))

/** What the ship's surgeon makes of a sickness: chests opened, the dead, and days abed. */
export type Treatment = { treated: number; chestsUsed: number; died: number; days: number }

/**
 * Up to five sick for every chest aboard are treated: few of them die and
 * they are up in three days. The untreated die by halves and lie a week.
 * A surgeon aboard (`surgeon`: how well he does his work, 0 for none) saves
 * half of those who would die and has the rest up sooner.
 */
export const treatSick = (sick: number, stores: Stores, surgeon = 0): Treatment => {
  const dying = 1 - SURGEON_DEATH_CUT * surgeon
  const treated = Math.min(sick, medicineOf(stores) * PATIENTS_PER_CHEST)
  const untreated = sick - treated
  const died = Math.min(
    sick,
    Math.round(treated * DEATH_SHARE_TREATED * dying) +
      Math.round(untreated * DEATH_SHARE_UNTREATED * dying),
  )
  return {
    treated,
    chestsUsed: Math.ceil(treated / PATIENTS_PER_CHEST),
    died,
    days:
      untreated > 0
        ? SICK_DAYS_UNTREATED - (surgeon > 0 ? SURGEON_DAYS_CUT.untreated : 0)
        : SICK_DAYS_TREATED - (surgeon > 0 ? SURGEON_DAYS_CUT.treated : 0),
  }
}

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

/** Food, medicine and charges beyond a smaller ship's store room are sold back at the price paid. */
export const fitStores = (
  stores: Stores,
  type: ShipTypeId,
  portId: PortId,
): { stores: Stores; refund: number } => {
  const extra = Math.max(0, stores.provisions - rationCapacity(type))
  const extraChests = Math.max(0, medicineOf(stores) - medicineCapacity(type))
  const extraCharges = Math.max(0, (stores.charges ?? 0) - chargeCapacity(type))
  const refund =
    Math.floor((extra / RATIONS_PER_BARREL) * barrelPrice(portId)) +
    extraChests * MEDICINE_PRICE +
    extraCharges * CHARGE_PRICE
  return {
    stores: {
      ...stores,
      provisions: stores.provisions - extra,
      ...(stores.medicine !== undefined && { medicine: stores.medicine - extraChests }),
      ...(stores.charges !== undefined && { charges: stores.charges - extraCharges }),
    },
    refund,
  }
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

/** Barrels "top up" buys, or as many as the purse can pay for. */
export const affordableBarrels = (
  player: Player,
  stores: Stores,
  type: ShipTypeId,
  portId: PortId,
): number => Math.min(barrelsToTopUp(stores, type), Math.floor(player.gold / barrelPrice(portId)))

export type MealDay = { stores: Stores; crew: Crew; starved: number }

/**
 * A day at sea: every hand eats a ration. When the barrels run dry, a share
 * of the sailors is lost to hunger that day (at least one).
 */
export const eatDay = (stores: Stores, crew: Crew, rationFactor = 1): MealDay => {
  const eaten = rationsADay(crew, rationFactor)
  if (stores.provisions >= eaten)
    return { stores: { ...stores, provisions: stores.provisions - eaten }, crew, starved: 0 }
  const starved = Math.min(crew.sailors, Math.max(1, Math.ceil(crew.sailors * HUNGER_LOSS_SHARE)))
  return {
    stores: { ...stores, provisions: 0 },
    crew: { ...crew, sailors: crew.sailors - starved },
    starved,
  }
}
