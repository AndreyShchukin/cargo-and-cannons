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
