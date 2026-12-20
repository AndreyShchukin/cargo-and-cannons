import type { PortId } from '../data/ports.ts'

/**
 * Ports still waiting for their own painted harbour and tavern borrow a
 * look-alike's pictures: Arkhangelsk, shut by the plague, takes Bergen's;
 * the Far East borrows from Elmina, Lisbon, Havana and Veracruz until its
 * own pictures are drawn.
 */
const STAND_INS = {
  arkhangelsk: 'bergen',
  mozambique: 'elmina',
  mocha: 'alexandria',
  hormuz: 'alexandria',
  surat: 'istanbul',
  goa: 'lisbon',
  cochin: 'elmina',
  colombo: 'elmina',
  malacca: 'elmina',
  bantam: 'elmina',
  ambon: 'elmina',
  macao: 'lisbon',
  nagasaki: 'lisbon',
  manila: 'havana',
  acapulco: 'veracruz',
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
