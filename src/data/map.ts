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
