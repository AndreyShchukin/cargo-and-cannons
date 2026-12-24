import type { GeoPoint } from './map.ts'

/** The sunken galleon of the silver fleet: where she may lie, and what a diving bell can bring up. */

/** Chance an old diver sits in a tavern on a day with word of the wreck, and his price as a share of the least she may hold. */
export const DIVER_CHANCE = 0.08
export const DIVER_PRICE = 0.12

/** The wreck lies at least this far from the port, straight across, and at most this far by sea, in miles. */
export const WRECK_NEAREST = 80
export const WRECK_VOYAGE = 1300

/** The bell can be lowered from this close, in miles. */
export const DIVING_RANGE = 15

/** Shoals and capes on the way of the silver from the Indies to Seville, and on to Genoa and Flanders. */
export const WRECK_SITES = {
  cadiz: { at: { lat: 36.4, lon: -6.9 }, where: 'на мілині Кадіської затоки' },
  stVincent: { at: { lat: 36.8, lon: -9.2 }, where: 'біля мису Сан-Вісенті' },
  berlengas: { at: { lat: 39.5, lon: -9.9 }, where: 'біля островів Берленгаш' },
  finisterre: { at: { lat: 42.9, lon: -9.7 }, where: 'біля мису Фіністерре' },
  ushant: { at: { lat: 48.4, lon: -5.7 }, where: 'біля острова Уессан' },
  scilly: { at: { lat: 49.7, lon: -6.6 }, where: 'біля островів Сіллі' },
  portoSanto: { at: { lat: 33.2, lon: -16 }, where: 'біля острова Порту-Санту' },
  faial: { at: { lat: 38.9, lon: -28.6 }, where: 'біля острова Файял' },
  santaMaria: { at: { lat: 36.9, lon: -25 }, where: 'біля острова Санта-Марія' },
  lanzarote: { at: { lat: 28.9, lon: -13.2 }, where: 'біля острова Лансароте' },
  sal: { at: { lat: 16.5, lon: -23.2 }, where: 'біля острова Сал' },
  ibiza: { at: { lat: 38.5, lon: 1.2 }, where: 'біля острова Ібіца' },
  sardinia: { at: { lat: 38.7, lon: 8 }, where: 'біля берегів Сардинії' },
  florida: { at: { lat: 24.4, lon: -81.5 }, where: 'на рифах Флориди' },
  bahama: { at: { lat: 26.6, lon: -79.3 }, where: 'у Багамській протоці' },
  silverBank: { at: { lat: 20.5, lon: -69.8 }, where: 'на мілинах Еспаньйоли' },
  bermuda: { at: { lat: 32.5, lon: -64.9 }, where: 'біля Бермудських островів' },
  jamaica: { at: { lat: 17, lon: -77.8 }, where: 'на мілинах південніше Ямайки' },
  veracruz: { at: { lat: 19.6, lon: -95.6 }, where: 'на рифах Веракруса' },
  cartagena: { at: { lat: 10.6, lon: -75.9 }, where: 'біля берегів Картахени' },
} as const satisfies Record<string, { at: GeoPoint; where: string }>

export type WreckSiteId = keyof typeof WRECK_SITES

export const WRECK_SITE_IDS = Object.keys(WRECK_SITES) as WreckSiteId[]

/** Times the bell can be lowered, one a day, and the breaths of air in it each time. */
export const DIVES = 3
export const BELL_AIR = 5

/**
 * What lies in the wreck: how many trips from the bell it takes to clear, the share of her worth
 * each trip brings, the air it takes and what it adds to the danger of that trip.
 */
export const LIFTS = {
  chests: { count: 6, share: 0.08, air: 1, risk: 0 },
  guns: { count: 3, share: 0.14, air: 2, risk: 0.03 },
  cabin: { count: 1, share: 0.25, air: 2, risk: 0.05 },
} as const

export type LiftId = keyof typeof LIFTS

export const LIFT_IDS = Object.keys(LIFTS) as LiftId[]

/** Bronze guns brought up in one trip. */
export const GUNS_A_LIFT = 2

/** Chance that the chain parts on each trip of a dive: the longer below, the worse the sway. */
export const CHAIN_RISK = [0, 0.02, 0.05, 0.1, 0.17] as const

/** The chain wears with every dive already made, and strains under the bronze already in the bell. */
export const WORN_CHAIN_RISK = 0.01
export const HEAVY_BELL_RISK = 0.03

/** Chance that a diver is lost with the bell. */
export const DIVER_LOST = 0.4

/** Experience for a wreck cleared to the last chest; less for a part of her. */
export const GALLEON_XP = 400
