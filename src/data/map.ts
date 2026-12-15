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
  amsterdam: { lat: 52.38, lon: 4.9 },
  london: { lat: 51.5, lon: -0.08 },
  seville: { lat: 37.38, lon: -6.0 },
  venice: { lat: 45.43, lon: 12.34 },
  marseille: { lat: 43.3, lon: 5.37 },
  lubeck: { lat: 53.87, lon: 10.69 },
  bergen: { lat: 60.39, lon: 5.32 },
  istanbul: { lat: 41.01, lon: 28.97 },
  angra: { lat: 38.65, lon: -27.22 },
  ribeiraGrande: { lat: 14.92, lon: -23.6 },
  elmina: { lat: 5.08, lon: -1.35 },
  arkhangelsk: { lat: 64.7, lon: 40.4 },
  havana: { lat: 23.14, lon: -82.36 },
  veracruz: { lat: 19.2, lon: -96.13 },
  cartagena: { lat: 10.42, lon: -75.55 },
  salvador: { lat: -12.97, lon: -38.51 },
  recife: { lat: -8.05, lon: -34.88 },
  mozambique: { lat: -15.03, lon: 40.73 },
  mocha: { lat: 13.32, lon: 43.25 },
  hormuz: { lat: 27.07, lon: 56.46 },
  surat: { lat: 21.1, lon: 72.7 },
  goa: { lat: 15.49, lon: 73.82 },
  cochin: { lat: 9.96, lon: 76.24 },
  colombo: { lat: 6.94, lon: 79.84 },
} as const satisfies Record<PortId, GeoPoint>
