import type { PortId } from './ports.ts'

/** A point on the globe in degrees: north latitude, east longitude (west is negative). */
export type GeoPoint = { lat: number; lon: number }

/** Real coordinates of each port's harbour. */
export const PORT_POSITIONS = {
  lisbon: { lat: 38.7, lon: -9.14 },
  antwerp: { lat: 51.22, lon: 4.4 },
  genoa: { lat: 44.41, lon: 8.93 },
  gdansk: { lat: 54.4, lon: 18.67 },
  madeira: { lat: 32.65, lon: -16.91 },
  alexandria: { lat: 31.2, lon: 29.92 },
} as const satisfies Record<PortId, GeoPoint>

/**
 * Open-sea points that routes bend around, so a ship follows the coast
 * instead of crossing land (Lisbon to Gdansk goes round Denmark).
 */
export const WAYPOINT_POSITIONS = {
  capeStVincent: { lat: 36.8, lon: -9.4 },
  capeRoca: { lat: 38.8, lon: -10.2 },
  finisterre: { lat: 43.4, lon: -10.6 },
  ushant: { lat: 48.6, lon: -6.2 },
  channel: { lat: 50.0, lon: -3.0 },
  dover: { lat: 51.0, lon: 1.5 },
  scheldt: { lat: 51.55, lon: 3.2 },
  northSea: { lat: 53.5, lon: 3.5 },
  jutland: { lat: 57.4, lon: 6.6 },
  skagen: { lat: 58.25, lon: 10.7 },
  kattegat: { lat: 57.2, lon: 11.3 },
  oresund: { lat: 56.04, lon: 12.66 },
  oresundMid: { lat: 55.65, lon: 12.82 },
  oresundSouth: { lat: 55.3, lon: 12.75 },
  bornholm: { lat: 54.9, lon: 14.6 },
  rozewie: { lat: 55.1, lon: 18.3 },
  gulfOfGdansk: { lat: 54.7, lon: 19.0 },
  gibraltar: { lat: 35.95, lon: -5.6 },
  alboran: { lat: 36.1, lon: -3.0 },
  balearic: { lat: 38.3, lon: 3.0 },
  tyrrhenian: { lat: 41.2, lon: 10.8 },
  sicilyChannel: { lat: 37.5, lon: 11.7 },
} as const satisfies Record<string, GeoPoint>

export type WaypointId = keyof typeof WAYPOINT_POSITIONS

/** Anything a route can pass through: a port or an open-sea waypoint. */
export type SeaNodeId = PortId | WaypointId

export const SEA_NODE_POSITIONS: Record<SeaNodeId, GeoPoint> = {
  ...PORT_POSITIONS,
  ...WAYPOINT_POSITIONS,
}

/** Two-way sea lanes; each is a straight stretch of open water. */
export const SEA_LANES = [
  // Atlantic coast of Iberia
  ['lisbon', 'capeRoca'],
  ['capeRoca', 'capeStVincent'],
  ['capeRoca', 'finisterre'],
  ['capeStVincent', 'gibraltar'],
  ['madeira', 'capeStVincent'],
  ['madeira', 'capeRoca'],
  ['madeira', 'finisterre'],
  // Bay of Biscay, the Channel, the North Sea
  ['finisterre', 'ushant'],
  ['ushant', 'channel'],
  ['channel', 'dover'],
  ['antwerp', 'scheldt'],
  ['dover', 'scheldt'],
  ['scheldt', 'northSea'],
  ['dover', 'northSea'],
  // Round Denmark into the Baltic
  ['northSea', 'jutland'],
  ['jutland', 'skagen'],
  ['skagen', 'kattegat'],
  ['kattegat', 'oresund'],
  ['oresund', 'oresundMid'],
  ['oresundMid', 'oresundSouth'],
  ['oresundSouth', 'bornholm'],
  ['bornholm', 'rozewie'],
  ['rozewie', 'gulfOfGdansk'],
  ['gulfOfGdansk', 'gdansk'],
  // Mediterranean
  ['gibraltar', 'alboran'],
  ['alboran', 'balearic'],
  ['balearic', 'genoa'],
  ['balearic', 'sicilyChannel'],
  ['genoa', 'tyrrhenian'],
  ['tyrrhenian', 'sicilyChannel'],
  ['sicilyChannel', 'alexandria'],
] as const satisfies readonly (readonly [SeaNodeId, SeaNodeId])[]
