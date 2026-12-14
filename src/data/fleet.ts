import type { GeoPoint } from './map.ts'
import type { PortId } from './ports.ts'
import type { RegionId } from './regions.ts'
import type { ShipTypeId } from './ships.ts'

/** Who sails the other ships on the map. */
export type NpcKind = 'trader' | 'pirate' | 'navy'

/** Waters a pirate or a warship keeps to: a circle round a point at sea. */
export type Station = {
  centre: GeoPoint
  /** Nautical miles from the centre. */
  radius: number
}

type NpcBase = {
  /** «флейт «Свята Анна»»: the kind of ship and her name, as a sailor would say it. */
  name: string
  /** Nautical miles per day. */
  speed: number
  /** Her build, from the shipyards' catalogue: how she looks on the map. */
  type: ShipTypeId
}

/** Merchants sail from port to port and rest a few days in each. */
export type TraderSpec = NpcBase & {
  kind: 'trader'
  homePort: PortId
  /**
   * The regions whose ports she trades with; Europe alone when unset. A ship
   * that is no ocean-goer keeps to Europe whatever this says.
   */
  waters?: readonly RegionId[]
}

/** Pirates and warships cruise their station and never enter a port. */
export type CruiserSpec = NpcBase & {
  kind: 'pirate' | 'navy'
  /** «корсари з Алжиру», «армада Іспанії»: who sails her. */
  crew: string
  station: Station
}

export type NpcSpec = TraderSpec | CruiserSpec

export const NPC_IDS = [
  'anna',
  'stella',
  'fortuna',
  'pelican',
  'santa-cruz',
  'san-giorgio',
  'witte-valk',
  'mayflower',
  'san-lucar',
  'leone',
  'bonne-esperance',
  'adler',
  'nordstjernen',
  'bereket',
  'sao-jorge',
  'boa-viagem',
  'madre-de-deus',
  'sale-rover',
  'algiers-corsair',
  'dunkirker',
  'sea-hawk',
  'maltese-corsair',
  'malice-scourge',
  'roebuck',
  'armada',
  'genoa-galley',
  'ottoman-squadron',
  'royal-navy',
  'dutch-squadron',
  'venetian-galley',
  'portuguese-squadron',
] as const

export type NpcId = (typeof NPC_IDS)[number]

/**
 * The world's other ships. Stations are real haunts around 1600: the Salé
 * rovers off Morocco, the Barbary corsairs off Algiers, the Dunkirk
 * privateers in the Channel, English privateers off the Western Approaches,
 * the Knights of Malta raiding Ottoman shipping in the Aegean; navies guard
 * the waters of their own ports. Out in the Atlantic the Portuguese carried
 * Guinea gold from Elmina and island salt and grain, while English privateers
 * lay in wait off the Azores for the ships coming home (the «Roebuck» took
 * the great carrack «Madre de Deus» there in 1592) and a Portuguese squadron
 * cruised the islands to bring the fleets in.
 */
export const NPCS = {
  anna: {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Свята Анна»',
    speed: 75,
    homePort: 'antwerp',
  },
  stella: {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Морська зірка»',
    speed: 90,
    homePort: 'lisbon',
    waters: ['europe', 'atlantic'],
  },
  fortuna: { kind: 'trader', type: 'nava', name: 'нава «Фортуна»', speed: 80, homePort: 'genoa' },
  pelican: {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Пелікан»',
    speed: 75,
    homePort: 'gdansk',
  },
  'santa-cruz': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Санта-Крус»',
    speed: 70,
    homePort: 'madeira',
    waters: ['europe', 'atlantic'],
  },
  'san-giorgio': {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Сан-Джорджо»',
    speed: 85,
    homePort: 'alexandria',
  },
  'witte-valk': {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Білий Сокіл»',
    speed: 80,
    homePort: 'amsterdam',
  },
  mayflower: {
    kind: 'trader',
    type: 'pinnace',
    name: 'пінаса «Квітка травня»',
    speed: 85,
    homePort: 'london',
  },
  'san-lucar': {
    kind: 'trader',
    type: 'galleon',
    name: 'галеон «Сан-Лукар»',
    speed: 70,
    homePort: 'seville',
    waters: ['europe', 'atlantic'],
  },
  leone: {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Лев Святого Марка»',
    speed: 80,
    homePort: 'venice',
  },
  'bonne-esperance': {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Добра Надія»',
    speed: 80,
    homePort: 'marseille',
  },
  adler: {
    kind: 'trader',
    type: 'hulk',
    name: 'гульк «Орел Любека»',
    speed: 65,
    homePort: 'lubeck',
  },
  nordstjernen: {
    kind: 'trader',
    type: 'hoy',
    name: 'гой «Північна Зоря»',
    speed: 75,
    homePort: 'bergen',
  },
  bereket: {
    kind: 'trader',
    type: 'xebec',
    name: 'шебека «Берекет»',
    speed: 90,
    homePort: 'istanbul',
  },
  'sao-jorge': {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Сан-Жорже»',
    speed: 90,
    homePort: 'elmina',
    waters: ['atlantic', 'europe'],
  },
  'boa-viagem': {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Боа-Віажень»',
    speed: 90,
    homePort: 'ribeiraGrande',
    waters: ['atlantic'],
  },
  'madre-de-deus': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Мадре-де-Деуш»',
    speed: 70,
    homePort: 'angra',
    waters: ['atlantic', 'europe'],
  },
  'sale-rover': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Морський вовк»',
    crew: 'корсари з Сале',
    speed: 105,
    station: { centre: { lat: 35.2, lon: -10.5 }, radius: 330 },
  },
  'algiers-corsair': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Чорна чайка»',
    crew: 'корсари з Алжиру',
    speed: 105,
    station: { centre: { lat: 37.8, lon: 4 }, radius: 280 },
  },
  dunkirker: {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Чорний пес»',
    crew: 'дюнкеркські капери',
    speed: 100,
    station: { centre: { lat: 50.4, lon: 0.2 }, radius: 170 },
  },
  'sea-hawk': {
    kind: 'pirate',
    type: 'pinnace',
    name: 'пінаса «Морський яструб»',
    crew: 'англійські капери',
    speed: 100,
    station: { centre: { lat: 48.8, lon: -6.5 }, radius: 220 },
  },
  'maltese-corsair': {
    kind: 'pirate',
    type: 'galleass',
    name: 'галера «Свята Урсула»',
    crew: 'мальтійські корсари',
    speed: 95,
    station: { centre: { lat: 37.4, lon: 25.2 }, radius: 220 },
  },
  'malice-scourge': {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Бич Злоби»',
    crew: 'англійські капери',
    speed: 100,
    station: { centre: { lat: 38.0, lon: -25.0 }, radius: 320 },
  },
  roebuck: {
    kind: 'pirate',
    type: 'pinnace',
    name: 'пінаса «Козуля»',
    crew: 'англійські капери',
    speed: 105,
    station: { centre: { lat: 39.3, lon: -30.0 }, radius: 280 },
  },
  armada: {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Мартін»',
    crew: 'армада Іспанії',
    speed: 75,
    station: { centre: { lat: 38.4, lon: -10.2 }, radius: 220 },
  },
  'genoa-galley': {
    kind: 'navy',
    type: 'galleass',
    name: 'галеас «Капітана»',
    crew: 'флот Генуї',
    speed: 85,
    station: { centre: { lat: 43.6, lon: 8.6 }, radius: 170 },
  },
  'ottoman-squadron': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Султана»',
    crew: 'ескадра Османів',
    speed: 80,
    station: { centre: { lat: 32.6, lon: 28.5 }, radius: 240 },
  },
  'royal-navy': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Ковчег Королівський»',
    crew: 'флот Англії',
    speed: 80,
    station: { centre: { lat: 50.2, lon: -2.5 }, radius: 200 },
  },
  'dutch-squadron': {
    kind: 'navy',
    type: 'frigate',
    name: 'фрегат «Амелія»',
    crew: 'флот Сполучених провінцій',
    speed: 90,
    station: { centre: { lat: 53.0, lon: 3.6 }, radius: 180 },
  },
  'venetian-galley': {
    kind: 'navy',
    type: 'galleass',
    name: 'галеас «Капітана Венеції»',
    crew: 'флот Венеції',
    speed: 85,
    station: { centre: { lat: 43.8, lon: 14.6 }, radius: 130 },
  },
  'portuguese-squadron': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Крістован»',
    crew: 'ескадра Португалії',
    speed: 80,
    station: { centre: { lat: 38.4, lon: -27.5 }, radius: 300 },
  },
} as const satisfies Record<NpcId, NpcSpec>

/** Days a merchant lies in port between voyages, at least and at most. */
export const TRADER_REST_DAYS = { min: 1, max: 3 } as const

/** Days a cruiser drifts on her station before choosing the next spot to sail to. */
export const CRUISER_REST_DAYS = { min: 0, max: 2 } as const

/**
 * Days before a ship sunk or taken is replaced: a new hull fitted out and a
 * new crew found. Merchants come back soonest, from their home port; pirates
 * take longest to find another ship and men willing to sail her.
 */
export const REPLACEMENT_DAYS = {
  trader: { min: 10, max: 20 },
  pirate: { min: 30, max: 45 },
  navy: { min: 20, max: 30 },
} as const satisfies Record<NpcKind, { min: number; max: number }>

/** Share of merchants that set out with an empty hold, looking for a cargo. */
export const EMPTY_HOLD_CHANCE = 0.15

/** Share of merchants that set out laden to the gunwales. */
export const FULL_HOLD_CHANCE = 0.25

/** The rest carry somewhere between this share of their hold and a full one. */
export const PART_LOAD_MIN = 0.2

/** Kinds of goods a merchant carries, at most. */
export const MAX_CARGO_KINDS = 3

/** From this load up a merchant sits low in the water, and the lookout can tell. */
export const LADEN_LOAD = 0.7
