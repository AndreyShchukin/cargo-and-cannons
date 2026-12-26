import { PORTS, portTo, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import {
  convoySpeed,
  daysToIsland,
  type Convoy,
  type ConvoyOrderKind,
  type SupplyRun,
} from '../../engine/convoys.ts'
import type { Island } from '../../engine/island.ts'
import { isBreadShort } from '../../engine/islandSupplies.ts'
import type { EstatePerks } from '../../engine/production.ts'
import { milesLeft } from '../../engine/voyage.ts'
import { formatDays } from '../format.ts'

export const isLyingIn = (convoy: Convoy, portId: PortId | undefined): boolean =>
  portId !== undefined && convoy.port === portId && !convoy.course

export const hullShareOf = (convoy: Convoy): number =>
  convoy.ship.hull / SHIP_TYPES[convoy.ship.type].hull

/** Below this share of her hull a ship flies the flag that asks for a yard. */
const WORN_HULL = 0.5

/** What the player should look into, for the flag over the ship; nothing when all is well. */
export const troubleOf = (convoy: Convoy): string | undefined => {
  if (!convoy.captain) return 'без капітана'
  if (convoy.unpaid > 0) return 'не платять'
  if (hullShareOf(convoy) < WORN_HULL) return `корпус ${Math.round(hullShareOf(convoy) * 100)}%`
  return convoy.route || convoy.order || convoy.supply ? undefined : 'без наказу'
}

const daysLeftOf = (convoy: Convoy, perks?: EstatePerks): string => {
  const miles = convoy.course ? milesLeft(convoy.course) : 0
  return formatDays(Math.max(1, Math.ceil(miles / Math.max(1, convoySpeed(convoy, perks)))))
}

/** The port the ship is bound for; nothing when she sails to the island or lies idle. */
export const boundFor = (convoy: Convoy): PortId | undefined => {
  if (convoy.order) return convoy.order.port
  if (convoy.supply) return convoy.supply.leg === 'port' ? convoy.supply.port : undefined
  return convoy.route?.stops[convoy.next % convoy.route.stops.length]?.port
}

/** Where she is, in two or three words, for the plate under the ship. */
export const placeOf = (convoy: Convoy, perks?: EstatePerks): string => {
  if (!convoy.course) return convoy.port ? PORTS[convoy.port].name : 'біля острова'
  const port = boundFor(convoy)
  const goal = port ? portTo(port) : convoy.supply ? 'до острова' : 'у морі'
  return `${goal}, ${daysLeftOf(convoy, perks)}`
}

const ORDER_GOAL = {
  recall: ' і чекатимемо наказу',
  dismiss: ', там розпущу команду',
  sell: ', там продам вантаж і корабель',
} as const satisfies Record<ConvoyOrderKind, string>

/** What a captain on the supply run is about, and why he lies in port if he does. */
const supplyLine = (
  convoy: Convoy,
  { port, leg }: SupplyRun,
  island: Island | undefined,
  perks?: EstatePerks,
): string => {
  const { name } = PORTS[port]
  if (leg === 'island') {
    return convoy.course
      ? `Веземо припаси на острів, ще ${daysLeftOf(convoy, perks)}.`
      : `Вантажимо припаси в порту ${name}.`
  }
  if (convoy.course) return `Пливемо ${portTo(port)} по припаси, ще ${daysLeftOf(convoy, perks)}.`
  if (!convoy.port) return 'Стоїмо біля острова, вивантажуємо припаси.'
  if (convoy.port !== port) return `Вирушаємо ${portTo(port)} по припаси.`
  if (convoy.restDays > 0 || !island) return `Стоїмо в порту ${name}.`
  return isBreadShort(island, daysToIsland(convoy, port, perks))
    ? `Стоїмо в порту ${name}: хліба не купити, бракує грошей або він задорогий.`
    : `Стоїмо в порту ${name}, доки на острові не набереться потреб на рейс.`
}

/** What the captain reports when asked where he is and what he is doing. */
export const reportOf = (convoy: Convoy, island?: Island, perks?: EstatePerks): string => {
  const here = PORTS[convoy.port ?? 'lisbon'].name
  if (convoy.order) {
    const goal = `${portTo(convoy.order.port)}${ORDER_GOAL[convoy.order.kind]}`
    return convoy.course
      ? `За твоїм наказом пливемо ${goal}. Ще ${daysLeftOf(convoy, perks)}.`
      : `За твоїм наказом вирушаємо ${goal}.`
  }
  if (convoy.supply) return supplyLine(convoy, convoy.supply, island, perks)
  if (!convoy.route) return `Стоїмо в порту ${here} без наказу. Куди пливемо?`
  if (convoy.course) {
    const port = boundFor(convoy)
    return `Пливемо ${port ? portTo(port) : 'морем'}, ще ${daysLeftOf(convoy, perks)}.`
  }
  return `Вантажимося в порту ${here}.`
}
