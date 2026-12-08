import type { GeoPoint } from './map.ts'

/**
 * Water the simplified coastline loses: straits narrower than a cell and
 * the estuaries that lead to river ports. Each is a line of open cells.
 */
export const SEA_CHANNELS: Record<string, readonly GeoPoint[]> = {
  oresund: [
    { lat: 56.25, lon: 12.45 },
    { lat: 56.04, lon: 12.64 },
    { lat: 55.7, lon: 12.78 },
    { lat: 55.3, lon: 12.75 },
  ],
  gibraltar: [
    { lat: 35.95, lon: -6.2 },
    { lat: 35.97, lon: -5.6 },
    { lat: 36.05, lon: -5.0 },
  ],
  scheldt: [
    { lat: 51.5, lon: 3.4 },
    { lat: 51.4, lon: 3.9 },
    { lat: 51.33, lon: 4.25 },
    { lat: 51.22, lon: 4.4 },
  ],
  tagus: [
    { lat: 38.68, lon: -9.4 },
    { lat: 38.7, lon: -9.14 },
  ],
}
