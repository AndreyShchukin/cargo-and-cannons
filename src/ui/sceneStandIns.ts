import type { PortId } from '../data/ports.ts'

/**
 * Ports still waiting for their own painted harbour and tavern borrow a
 * look-alike's pictures: the Atlantic islands take Madeira's, Elmina takes
 * Lisbon's, Arkhangelsk takes Bergen's. Each gets its own art later.
 */
const STAND_INS = {
  angra: 'madeira',
  ribeiraGrande: 'madeira',
  elmina: 'lisbon',
  arkhangelsk: 'bergen',
} as const satisfies Partial<Record<PortId, PortId>>

type StandInPort = keyof typeof STAND_INS

/** Ports with pictures of their own. */
export type PaintedPortId = Exclude<PortId, StandInPort>

const isStandInPort = (portId: PortId): portId is StandInPort => portId in STAND_INS

/** Whose pictures this port shows: its own, or a stand-in's. */
export const artPortOf = (portId: PortId): PaintedPortId =>
  isStandInPort(portId) ? STAND_INS[portId] : portId

/** Whether the port still shows borrowed pictures. */
export const hasStandInArt = (portId: PortId): boolean => isStandInPort(portId)
