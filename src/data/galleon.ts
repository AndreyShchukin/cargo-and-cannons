import type { GeoPoint } from './map.ts'

/** The sunken galleon of the silver fleet: where she may lie, and what divers can bring up from her. */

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

/** Times the bell can be lowered, one a day. */
export const DIVES = 3

/**
 * What lies in and about the wreck: how many loads, the share of her worth in each, how a diver
 * swims with it beside swimming free, seconds to get hold of it, and how it weighs on the chain.
 */
export const LOADS = {
  chest: { count: 6, share: 0.08, pace: 0.72, grab: 0.7, weight: 1 },
  guns: { count: 3, share: 0.14, pace: 0.52, grab: 1.4, weight: 2.5 },
  cabin: { count: 1, share: 0.25, pace: 0.7, grab: 2, weight: 1 },
} as const

export type LoadKind = keyof typeof LOADS

export const LOAD_KINDS = Object.keys(LOADS) as LoadKind[]

/** Bronze guns brought up in one load. */
export const GUNS_A_LOAD = 2

/** The bottom is a disc this wide around the wreck, in yards; the bell hangs over its near side. */
export const SEA_FLOOR = { x: 46, y: 30 } as const
export const BELL = { x: 4, y: 17, radius: 3.6 } as const

/** Spots where the chests and the guns may lie, more than there are of either; the cabin is in the stern. */
export const CHEST_SPOTS = [
  { x: 5, y: 7 },
  { x: -7, y: 11 },
  { x: 17, y: 9 },
  { x: -1, y: -1 },
  { x: 13, y: -3 },
  { x: -15, y: 17 },
  { x: 26, y: 18 },
  { x: -9, y: -14 },
  { x: 8, y: -17 },
  { x: 24, y: -10 },
] as const
export const GUN_SPOTS = [
  { x: 33, y: 7 },
  { x: -29, y: 13 },
  { x: 20, y: 22 },
  { x: -20, y: -13 },
  { x: 1, y: -20 },
  { x: 31, y: -8 },
] as const
export const CABIN_SPOT = { x: -20, y: 0 } as const

/** The diver: yards a second, seconds of breath, how fast the bell gives it back, how close a hand reaches. */
export const DIVER = { speed: 8.5, breath: 18, refill: 9, reach: 3 } as const

/** A burst of speed: how much faster, for how long, the breath it costs and the rest after it. */
export const SPURT = { pace: 2, seconds: 0.8, breath: 2, rest: 1.6 } as const

/** Seconds of air in the bell for those who wait in it, and what each second of a diver's breath takes from it. */
export const BELL_AIR = 65
export const REFILL_COST = 0.45

/** A diver out of breath is hauled in on his line: yards a second, and the bell's air spent on reviving him. */
export const HAULED = { speed: 15, air: 12 } as const

/** Wear of the chain, of 1 for a sound one: each second, and each second for a unit of weight in the bell. */
export const CHAIN_WEAR = { idle: 0.0022, weight: 0.0007 } as const

/** The swell above: seconds between surges, of warning and of the surge; how it carries a diver and tears at the chain. */
export const SURGE = {
  every: { min: 9, max: 14 },
  warning: 1.6,
  seconds: 2.2,
  push: 6.5,
  tear: { min: 0.03, max: 0.075 },
  weight: 0.01,
} as const

/** Below this the chain is heard to crack. */
export const CHAIN_CRACKS = 0.3

/** Sharks: how many on each dive, how they swim, from how far they turn on a diver, and what a bite costs. */
export const SHARK = {
  onDive: [1, 1, 2],
  cruise: 6,
  charge: 19,
  sight: 15,
  turning: 1.1,
  chargeSeconds: 1.5,
  bite: 2.4,
  breath: 5,
  rest: 7,
} as const

/** The chain has parted: a diver outside the bell with less breath than this does not come up. */
export const LAST_BREATH = 6

/** Experience for a wreck cleared to the last chest; less for a part of her. */
export const GALLEON_XP = 400
