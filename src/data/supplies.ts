import type { PortId } from './ports.ts'
import { SHIP_TYPES, type ShipTypeId } from './ships.ts'

/**
 * Ship's stores: what the crew eats at sea, kept in the ship's own store
 * rooms, never in the hold (like the cannons).
 */

/** One barrel of provisions feeds this many hands for a day. */
export const RATIONS_PER_BARREL = 10

/** Ducats for a barrel of provisions in most ports. */
export const BARREL_PRICE = 3

/** Ports of grain and fish, where provisions come cheaper; the Azores baked bread for the fleets. */
export const CHEAP_FOOD_PORTS: readonly PortId[] = ['gdansk', 'bergen', 'lubeck', 'angra']

/** Ducats for a barrel in those ports. */
export const CHEAP_BARREL_PRICE = 2

/** "Top up" buys this many days of food for the ship's largest crew. */
export const STORE_DAYS_FOR_FULL_CREW = 40

/** An ocean-going ship's store room holds this many days, for the long passages; a coastal one only the usual. */
export const OCEAN_STORE_DAYS = 120

/** Days of food for her largest crew that the ship's store room holds. */
export const storeDaysOf = (type: ShipTypeId): number =>
  SHIP_TYPES[type].oceanGoing ? OCEAN_STORE_DAYS : STORE_DAYS_FOR_FULL_CREW

/** A new captain, and a save from before the stores, sails with this many days of food. */
export const STARTING_FOOD_DAYS = 30

/** A captain gone broke is given this many days of food in port, so he can always sail on. */
export const RESCUE_FOOD_DAYS = 10

/** The voyage card warns when the food runs out this many days before the end. */
export const FOOD_WARNING_DAYS = 3

/** Each day without food this share of the sailors is lost, at least one. */
export const HUNGER_LOSS_SHARE = 0.1

/** Barrels of provisions the ship's store room holds. */
export const barrelCapacity = (type: ShipTypeId): number =>
  (SHIP_TYPES[type].crew.max * storeDaysOf(type)) / RATIONS_PER_BARREL

/** Barrels "top up" fills to: the usual days of food, however big the store room. */
export const usualBarrels = (type: ShipTypeId): number =>
  (SHIP_TYPES[type].crew.max * STORE_DAYS_FOR_FULL_CREW) / RATIONS_PER_BARREL

/** Ducats for one barrel in this port. */
export const barrelPrice = (portId: PortId): number =>
  CHEAP_FOOD_PORTS.includes(portId) ? CHEAP_BARREL_PRICE : BARREL_PRICE

/** Ducats for a chest of medicine (herbs, theriac, a surgeon's tools). */
export const MEDICINE_PRICE = 25

/** Sick sailors one chest treats. */
export const PATIENTS_PER_CHEST = 5

/** A new captain sails with this many chests. */
export const STARTING_MEDICINE = 1

/** Share of the sick who die without medicine, and with it. */
export const DEATH_SHARE_UNTREATED = 0.5
export const DEATH_SHARE_TREATED = 0.1

/** Days the sick lie in their hammocks before they can work again, without medicine and with it. */
export const SICK_DAYS_UNTREATED = 7
export const SICK_DAYS_TREATED = 3

/** Chests of medicine the store room holds: one for every eight berths, at least two. */
export const medicineCapacity = (type: ShipTypeId): number =>
  Math.max(2, Math.ceil(SHIP_TYPES[type].crew.max / 8))

/** Ducats for a charge of powder and shot; one charge serves any shot, round, chain or grape. */
export const CHARGE_PRICE = 2

/** Charges the store room holds for each gun port. */
export const CHARGES_PER_GUN_PORT = 20

/** "Fill up" buys this many charges for each cannon mounted (two battles' worth or so). */
export const CHARGES_PER_CANNON = 20

/** Charges a save from before they were counted finds aboard for each cannon. */
export const OLD_SAVE_CHARGES_PER_CANNON = 10

/** Charges taken from a captured ship's magazine for each of her guns, at least and at most. */
export const PRIZE_CHARGES_PER_CANNON = { min: 5, max: 10 } as const

/** Fewer charges than this many volleys turns the figure brick red. */
export const LOW_CHARGES_VOLLEYS = 3

/** Charges the store room holds. */
export const chargeCapacity = (type: ShipTypeId): number =>
  SHIP_TYPES[type].gunPorts * CHARGES_PER_GUN_PORT
