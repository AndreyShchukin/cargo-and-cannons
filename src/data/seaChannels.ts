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
  thames: [
    { lat: 51.48, lon: 1.0 },
    { lat: 51.47, lon: 0.6 },
    { lat: 51.5, lon: 0.3 },
    { lat: 51.49, lon: 0.05 },
    { lat: 51.5, lon: -0.08 },
  ],
  guadalquivir: [
    { lat: 36.78, lon: -6.4 },
    { lat: 36.95, lon: -6.25 },
    { lat: 37.15, lon: -6.08 },
    { lat: 37.38, lon: -6.0 },
  ],
  tagus: [
    { lat: 38.68, lon: -9.4 },
    { lat: 38.7, lon: -9.14 },
  ],
  dardanelles: [
    { lat: 40.0, lon: 26.1 },
    { lat: 40.2, lon: 26.4 },
    { lat: 40.4, lon: 26.68 },
    { lat: 40.55, lon: 27.0 },
    { lat: 40.65, lon: 27.4 },
  ],
  bosphorus: [
    { lat: 40.85, lon: 28.9 },
    { lat: 41.0, lon: 29.0 },
    { lat: 41.1, lon: 29.06 },
    { lat: 41.25, lon: 29.12 },
    { lat: 41.35, lon: 29.2 },
  ],
  kerch: [
    { lat: 45.1, lon: 36.45 },
    { lat: 45.3, lon: 36.55 },
    { lat: 45.45, lon: 36.6 },
  ],
}

/**
 * Straits beyond Europe that the coarse world grid would close, kept open
 * for the voyages and ports of the wider world.
 */
export const WORLD_CHANNELS: Record<string, readonly GeoPoint[]> = {
  babElMandeb: [
    { lat: 13.2, lon: 42.9 },
    { lat: 12.6, lon: 43.35 },
    { lat: 12.2, lon: 43.9 },
  ],
  hormuz: [
    { lat: 25.6, lon: 55.6 },
    { lat: 26.4, lon: 56.3 },
    { lat: 26.5, lon: 56.7 },
    { lat: 25.9, lon: 57.3 },
  ],
  malacca: [
    { lat: 5.5, lon: 98.5 },
    { lat: 3.5, lon: 100.4 },
    { lat: 2.2, lon: 101.8 },
    { lat: 1.4, lon: 103.3 },
    { lat: 1.2, lon: 104.0 },
    { lat: 1.5, lon: 104.6 },
  ],
  sunda: [
    { lat: -6.4, lon: 105.2 },
    { lat: -5.95, lon: 105.75 },
    { lat: -5.6, lon: 106.2 },
  ],
  whiteSea: [
    { lat: 67.6, lon: 41.5 },
    { lat: 66.6, lon: 40.6 },
    { lat: 65.8, lon: 39.6 },
    { lat: 64.7, lon: 40.4 },
  ],
}
