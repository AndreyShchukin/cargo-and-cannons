import { PORTS, type PortId } from './ports.ts'
import type { RegionId } from './regions.ts'
import { PORT_STATE, type StateId } from './states.ts'

/**
 * Spain kept the trade of its American colonies for its own, and Portugal
 * (under the same king since 1580) that of its Indian forts: a foreigner
 * dealt there only as a friend of the crown, under a bought licence, or
 * through smugglers on a quiet beach.
 */
export const LICENCE_STATE: StateId = 'spain'

/** Ducats the governor's office asks for a licence to trade in every Spanish colony. */
export const LICENCE_PRICE = 500

/** Days a licence runs. */
export const LICENCE_DAYS = 365

/** Without a licence the smugglers take this share: you pay more and get less. */
export const SMUGGLER_CUT = 0.2

/** Standing with Spain lost for each smuggled deal. */
export const SMUGGLING_STANDING_LOSS = 1

/** Regions where the crown's colonies are closed to foreigners: America and Portuguese India. */
const CLOSED_REGIONS: readonly RegionId[] = ['newWorld', 'indian']

/** A colonial port where the crown's trade laws hold. */
export const isColonialPort = (portId: PortId): boolean =>
  CLOSED_REGIONS.includes(PORTS[portId].region) && PORT_STATE[portId] === LICENCE_STATE
