import { PORTS, type PortId } from './ports.ts'
import { PORT_STATE, type StateId } from './states.ts'

/**
 * Spain kept the trade of its American colonies for its own: a foreigner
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

/** A colonial port where Spain's trade laws hold. */
export const isColonialPort = (portId: PortId): boolean =>
  PORTS[portId].region === 'newWorld' && PORT_STATE[portId] === LICENCE_STATE
