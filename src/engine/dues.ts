import { PORT_DUES, SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { PORT_STATE } from '../data/states.ts'
import type { PortId } from '../data/ports.ts'
import { isFriendly, isHostile, type Reputation } from './reputation.ts'

/** Ducats a ship pays to come into a port: more for a bigger ship, less for a friend of the crown. */
export const portDues = (type: ShipTypeId, portId: PortId, reputation: Reputation): number => {
  const stateId = PORT_STATE[portId]
  const standing = isFriendly(reputation, stateId)
    ? PORT_DUES.friend
    : isHostile(reputation, stateId)
      ? PORT_DUES.enemy
      : 1
  return Math.round((PORT_DUES.base + SHIP_TYPES[type].price * PORT_DUES.priceShare) * standing)
}
