import type { GeoPoint } from './map.ts'
import type { PortId } from './ports.ts'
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
export type TraderSpec = NpcBase & { kind: 'trader'; homePort: PortId }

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
  'sale-rover',
  'algiers-corsair',
  'dunkirker',
  'armada',
  'genoa-galley',
  'ottoman-squadron',
] as const

export type NpcId = (typeof NPC_IDS)[number]

/**
 * The world's other ships. Stations are real haunts around 1600: the Salé
 * rovers off Morocco, the Barbary corsairs off Algiers, the Dunkirk
 * privateers in the Channel; navies guard the waters of their own ports.
 */
export const NPCS = {
  anna: {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Свята Анна»',
    speed: 110,
    homePort: 'antwerp',
  },
  stella: {
    kind: 'trader',
    type: 'caravel',
    name: 'каравела «Морська зірка»',
    speed: 130,
    homePort: 'lisbon',
  },
  fortuna: { kind: 'trader', type: 'nava', name: 'нава «Фортуна»', speed: 115, homePort: 'genoa' },
  pelican: {
    kind: 'trader',
    type: 'fluyt',
    name: 'флейт «Пелікан»',
    speed: 105,
    homePort: 'gdansk',
  },
  'santa-cruz': {
    kind: 'trader',
    type: 'carrack',
    name: 'каракка «Санта-Крус»',
    speed: 100,
    homePort: 'madeira',
  },
  'san-giorgio': {
    kind: 'trader',
    type: 'nava',
    name: 'нава «Сан-Джорджо»',
    speed: 120,
    homePort: 'alexandria',
  },
  'sale-rover': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Морський вовк»',
    crew: 'корсари з Сале',
    speed: 150,
    station: { centre: { lat: 35.2, lon: -10.5 }, radius: 330 },
  },
  'algiers-corsair': {
    kind: 'pirate',
    type: 'xebec',
    name: 'шебека «Чорна чайка»',
    crew: 'корсари з Алжиру',
    speed: 150,
    station: { centre: { lat: 37.8, lon: 4 }, radius: 280 },
  },
  dunkirker: {
    kind: 'pirate',
    type: 'frigate',
    name: 'фрегат «Чорний пес»',
    crew: 'дюнкеркські капери',
    speed: 140,
    station: { centre: { lat: 50.4, lon: 0.2 }, radius: 170 },
  },
  armada: {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Сан-Мартін»',
    crew: 'армада Іспанії',
    speed: 110,
    station: { centre: { lat: 38.4, lon: -10.2 }, radius: 220 },
  },
  'genoa-galley': {
    kind: 'navy',
    type: 'galleass',
    name: 'галеас «Капітана»',
    crew: 'флот Генуї',
    speed: 120,
    station: { centre: { lat: 43.6, lon: 8.6 }, radius: 170 },
  },
  'ottoman-squadron': {
    kind: 'navy',
    type: 'galleon',
    name: 'галеон «Султана»',
    crew: 'ескадра Османів',
    speed: 115,
    station: { centre: { lat: 32.6, lon: 28.5 }, radius: 240 },
  },
} as const satisfies Record<NpcId, NpcSpec>

/** Days a merchant lies in port between voyages, at least and at most. */
export const TRADER_REST_DAYS = { min: 1, max: 3 } as const

/** Days a cruiser drifts on her station before choosing the next spot to sail to. */
export const CRUISER_REST_DAYS = { min: 0, max: 2 } as const
