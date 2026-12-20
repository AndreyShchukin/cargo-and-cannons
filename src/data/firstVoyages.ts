import type { PortId } from './ports.ts'

/**
 * The first table on opening day. Rank the starting ports by the net return
 * per day of an affordable lot. Keep the result here so opening the tavern
 * doesn't run a sea-path search to every port. Checked by sim/firstVoyage.sim.ts.
 */
export const FIRST_VOYAGES: Partial<Record<PortId, PortId>> = {
  lisbon: 'madeira',
  antwerp: 'bergen',
  genoa: 'marseille',
  gdansk: 'lubeck',
  madeira: 'lisbon',
  alexandria: 'istanbul',
  amsterdam: 'antwerp',
  london: 'bergen',
  seville: 'lisbon',
  venice: 'alexandria',
  marseille: 'genoa',
  lubeck: 'gdansk',
  bergen: 'antwerp',
  istanbul: 'alexandria',
}

export const FIRST_VOYAGE_MAX_DAYS = 24
export const FIRST_VOYAGE_RESERVE_DAYS = 3
