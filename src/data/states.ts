import type { GeoPoint } from './map.ts'
import type { PortId } from './ports.ts'
import { IBERIAN_OVERSEAS, WORLD_STATES } from './worldStates.ts'

/**
 * The states of around 1600, simplified for a game map: Europe and the
 * Mediterranean here, the rest of the world in worldStates.ts.
 * Borders were drawn by hand from historical atlases; they are rough on
 * purpose. Territory outlines may run far out to sea: the map clips them
 * to land, so only land borders show.
 */

/** [latitude, longitude], kept short so outlines stay readable. */
type LatLon = readonly [number, number]

export const STATE_IDS = [
  'spain',
  'france',
  'england',
  'scotland',
  'empire',
  'spanishNetherlands',
  'dutchRepublic',
  'poland',
  'ottoman',
  'venice',
  'papalStates',
  'genoa',
  'denmark',
  'sweden',
  'morocco',
  // beyond Europe; the order matters where outlines overlap: the first one listed keeps the land
  'muscovy',
  'safavid',
  'mughal',
  'nogai',
  'kazakh',
  'khiva',
  'bukhara',
  'ahmadnagar',
  'golconda',
  'bijapur',
  'vijayanagara',
  'kandy',
  'tibet',
  'yarkent',
  'mongols',
  'ming',
  'joseon',
  'japan',
  'daiViet',
  'lanXang',
  'cambodia',
  'ayutthaya',
  'toungoo',
  'aceh',
  'johor',
  'banten',
  'mataram',
  'brunei',
  'maguindanao',
  'ternate',
  'ethiopia',
  'funj',
  'ajuran',
  'bornu',
  'mali',
  'oyo',
  'benin',
  'kongo',
  'ndongo',
  'mutapa',
] as const

export type StateId = (typeof STATE_IDS)[number]

export type HistoricState = {
  id: StateId
  name: string
  /** One outline per separate piece of territory. */
  territories: readonly (readonly GeoPoint[])[]
  /** Where the name and coat of arms sit. */
  labelAt: GeoPoint
}

export type Capital = { name: string; position: GeoPoint; stateId: StateId }

// Shared stretches of border, so neighbours meet without gaps.
const PYRENEES: LatLon[] = [
  [43.38, -1.78],
  [43.0, -1.2],
  [42.75, 0.0],
  [42.7, 1.7],
  [42.85, 2.2],
  [42.95, 3.05],
]
/** France's eastern border, south to north, ending where it meets the Spanish Netherlands. */
const FRANCE_EAST: LatLon[] = [
  [43.7, 7.2],
  [44.4, 6.9],
  [45.1, 6.1],
  [45.6, 5.9],
  [46.2, 5.9],
  [46.6, 5.3],
  [47.3, 5.4],
  [47.8, 5.5],
  [48.4, 5.7],
  [49.0, 5.5],
  [49.55, 5.8],
]
/** France against the Spanish Netherlands, east to the Channel coast. */
const FRANCE_NORTH: LatLon[] = [
  [49.55, 5.8],
  [49.75, 4.9],
  [50.2, 4.1],
  [50.7, 3.1],
  [51.05, 2.4],
]
const NETHERLANDS_SPLIT: LatLon[] = [
  [51.4, 3.5],
  [51.45, 4.3],
  [51.5, 5.2],
  [51.8, 6.0],
]
/** Spanish Netherlands against the Empire, north to south. */
const NETHERLANDS_EMPIRE: LatLon[] = [
  [51.8, 6.0],
  [51.2, 6.1],
  [50.6, 6.1],
  [50.0, 6.4],
  [49.55, 5.8],
]
const DUTCH_EMPIRE: LatLon[] = [
  [51.8, 6.0],
  [52.3, 6.9],
  [53.25, 7.2],
]
const SCHLESWIG: LatLon[] = [
  [54.35, 8.6],
  [54.35, 9.6],
  [54.45, 10.2],
]
/** The Empire against Poland, from the Baltic south to the Carpathians. */
const EMPIRE_POLAND: LatLon[] = [
  [54.75, 17.4],
  [53.9, 16.9],
  [53.2, 16.3],
  [52.6, 15.7],
  [52.1, 15.8],
  [51.6, 16.6],
  [51.2, 17.8],
  [50.3, 18.6],
  [49.8, 18.8],
  [49.45, 18.9],
  [49.4, 19.6],
  [49.2, 20.5],
  [49.1, 21.6],
  [48.4, 22.6],
]
/** The Habsburg–Ottoman frontier across Hungary, east to the Adriatic. */
const OTTOMAN_FRONTIER: LatLon[] = [
  [48.4, 22.6],
  [47.9, 21.5],
  [48.0, 20.3],
  [47.8, 19.3],
  [47.3, 18.4],
  [46.5, 17.5],
  [46.1, 16.6],
  [45.5, 15.8],
  [45.1, 15.6],
  [44.6, 15.2],
]
/** Poland against the Ottoman vassals (Moldavia) and the steppe, west to east. */
const POLAND_SOUTH: LatLon[] = [
  [48.4, 22.6],
  [48.0, 24.5],
  [48.2, 26.0],
  [48.4, 27.5],
  [48.0, 29.0],
  [48.3, 31.5],
  [48.0, 34.0],
]
/** Venice's mainland border with the Empire, east to west. */
const VENICE_NORTH: LatLon[] = [
  [45.6, 13.75],
  [46.0, 13.6],
  [46.55, 12.8],
  [46.4, 12.0],
  [46.0, 11.6],
  [45.85, 11.0],
  [46.1, 10.4],
]
const VENICE_PAPAL: LatLon[] = [
  [45.05, 11.5],
  [44.95, 12.4],
]
const PAPAL_NAPLES: LatLon[] = [
  [41.28, 13.25],
  [41.7, 13.6],
  [42.3, 13.4],
  [42.9, 13.9],
]
const ENGLAND_SCOTLAND: LatLon[] = [
  [55.8, -2.05],
  [55.3, -2.6],
  [55.0, -3.1],
  [54.9, -3.4],
]
const DENMARK_SWEDEN: LatLon[] = [
  [56.15, 15.8],
  [56.2, 15.6],
  [56.6, 14.0],
  [57.3, 13.0],
  [57.72, 11.85],
]
const NORWAY_SWEDEN: LatLon[] = [
  [57.72, 11.85],
  [58.3, 12.3],
  [59.4, 12.0],
  [60.5, 12.5],
  [61.8, 12.2],
  [63.0, 12.1],
  [64.5, 13.9],
  [65.5, 14.5],
  [67.0, 16.0],
]
/** Danish Finnmark against Swedish Lapland, west to east. */
const LAPLAND: LatLon[] = [
  [68.4, 18.2],
  [69.0, 20.8],
  [69.2, 24.0],
  [69.1, 26.5],
]
const POLAND_SWEDEN: LatLon[] = [
  [58.0, 24.0],
  [57.8, 25.5],
  [57.7, 27.3],
  [57.9, 28.2],
]
const MOROCCO_ALGIERS: LatLon[] = [
  [35.15, -2.2],
  [29.0, -1.6],
]

const reversed = (points: LatLon[]): LatLon[] => [...points].reverse()

const outline = (...parts: LatLon[][]): GeoPoint[] =>
  parts.flat().map(([lat, lon]) => ({ lat, lon }))

const box = (north: number, west: number, south: number, east: number): GeoPoint[] =>
  outline([
    [north, west],
    [north, east],
    [south, east],
    [south, west],
  ])

const at = (lat: number, lon: number): GeoPoint => ({ lat, lon })

export const STATES = {
  spain: {
    id: 'spain',
    name: 'Іспанія',
    labelAt: at(38.95, -2.2),
    territories: [
      // Iberia, with Portugal and Roussillon (Iberian Union, 1580–1640)
      outline([[44.6, -10.5]], PYRENEES, [
        [42.9, 4.6],
        [37.0, 4.6],
        [36.6, -2.0],
        [35.98, -5.4],
        [36.0, -6.2],
        [36.5, -10.5],
      ]),
      // Madeira, the Azores, the Canaries and Cape Verde
      box(33.3, -17.5, 32.3, -16.0),
      box(40.0, -31.6, 36.8, -24.8),
      box(29.5, -18.5, 27.5, -13.2),
      box(17.3, -25.6, 14.7, -22.5),
      // Ceuta and Tangier, Portuguese outposts in Morocco
      box(35.95, -5.95, 35.7, -5.25),
      ...IBERIAN_OVERSEAS,
      // Kingdom of Naples with Sicily
      outline(
        [
          [41.28, 13.25],
          [40.6, 12.6],
          [38.4, 12.0],
          [36.4, 12.0],
          [36.4, 15.6],
          [37.8, 16.5],
          [39.6, 19.0],
          [41.0, 19.0],
          [42.6, 14.9],
        ],
        reversed(PAPAL_NAPLES),
      ),
      // Sardinia
      box(41.32, 8.0, 38.8, 10.0),
    ],
  },
  france: {
    id: 'france',
    name: 'Франція',
    labelAt: at(46.9, 2.4),
    territories: [
      outline(
        [
          [51.2, 2.0],
          [50.9, 1.4],
          [50.4, -0.5],
          [49.8, -3.0],
          [49.2, -4.8],
          [48.4, -6.0],
          [46.0, -3.0],
          [43.6, -2.0],
        ],
        PYRENEES,
        [
          [42.6, 4.5],
          [43.3, 7.1],
        ],
        FRANCE_EAST,
        FRANCE_NORTH.slice(1),
      ),
    ],
  },
  england: {
    id: 'england',
    name: 'Англія',
    labelAt: at(52.5, -1.6),
    territories: [
      // England, Wales and Ireland under the English crown
      outline(
        [
          [55.9, -1.0],
          [53.0, 2.5],
          [51.15, 1.6],
          [50.4, -1.0],
          [49.8, -5.5],
          [51.0, -11.0],
          [55.6, -10.0],
          [55.2, -5.8],
          [54.7, -4.3],
        ],
        reversed(ENGLAND_SCOTLAND),
      ),
    ],
  },
  scotland: {
    id: 'scotland',
    name: 'Шотландія',
    labelAt: at(56.9, -4.3),
    territories: [
      outline(ENGLAND_SCOTLAND, [
        [54.7, -4.3],
        [55.2, -5.8],
        [55.6, -7.5],
        [58.0, -8.5],
        [59.4, -8.0],
        [59.4, -1.0],
        [57.5, -1.0],
        [55.9, -1.0],
      ]),
    ],
  },
  empire: {
    id: 'empire',
    name: 'Священна Римська імперія',
    labelAt: at(49.3, 11.5),
    territories: [
      outline(
        [
          [53.25, 7.2],
          [53.8, 7.5],
          [54.35, 8.4],
        ],
        SCHLESWIG,
        [
          [54.8, 11.0],
          [54.75, 14.5],
          [54.9, 17.4],
        ],
        EMPIRE_POLAND,
        OTTOMAN_FRONTIER.slice(1),
        [[44.9, 14.2]],
        VENICE_NORTH,
        [
          [46.85, 10.5],
          [47.1, 9.6],
          [47.55, 9.5],
          [47.6, 8.5],
          [47.5, 7.5],
          [47.2, 7.0],
          [46.8, 6.4],
          [46.4, 6.1],
        ],
        FRANCE_EAST.slice(5),
        reversed(NETHERLANDS_EMPIRE).slice(1),
        DUTCH_EMPIRE.slice(1, -1),
      ),
    ],
  },
  spanishNetherlands: {
    id: 'spanishNetherlands',
    name: 'Іспанські Нідерланди',
    labelAt: at(50.05, 5.5),
    territories: [
      outline(
        [
          [51.05, 2.4],
          [51.5, 2.5],
        ],
        NETHERLANDS_SPLIT,
        NETHERLANDS_EMPIRE.slice(1),
        FRANCE_NORTH.slice(1, -1),
      ),
    ],
  },
  dutchRepublic: {
    id: 'dutchRepublic',
    name: 'Сполучені провінції',
    labelAt: at(52.75, 6.5),
    territories: [
      outline(
        [
          [51.4, 3.5],
          [51.6, 3.0],
          [53.6, 4.5],
          [53.7, 7.2],
        ],
        reversed(DUTCH_EMPIRE),
        reversed(NETHERLANDS_SPLIT).slice(1, -1),
      ),
    ],
  },
  poland: {
    id: 'poland',
    name: 'Річ Посполита',
    labelAt: at(53.9, 26.0),
    territories: [
      outline(
        [
          [54.75, 17.4],
          [55.0, 17.4],
          [55.6, 20.5],
          [57.0, 20.8],
          [57.6, 22.0],
          [57.9, 23.3],
        ],
        POLAND_SWEDEN,
        [
          [56.9, 28.3],
          [56.0, 28.3],
          [55.3, 30.9],
          [54.0, 31.8],
          [52.5, 34.0],
        ],
        reversed(POLAND_SOUTH),
        reversed(EMPIRE_POLAND).slice(1),
      ),
    ],
  },
  ottoman: {
    id: 'ottoman',
    name: 'Османська імперія',
    labelAt: at(42.7, 24.9),
    territories: [
      outline(
        POLAND_SOUTH,
        [
          // the Crimean Khan's steppe, the South Caucasus and Mesopotamia
          [47.5, 38.0],
          [46.5, 40.0],
          [44.5, 39.5],
          [43.0, 41.5],
          // Georgia, Shirvan and Tabriz, taken from Persia in 1590 and held until 1603
          [42.6, 44.5],
          [42.0, 48.2],
          [39.0, 49.0],
          [38.6, 47.5],
          [37.8, 46.0],
          [37.0, 44.8],
          [35.0, 45.8],
          [33.0, 46.2],
          [31.0, 47.7],
          [29.5, 48.5],
          // al-Hasa on the Gulf, round inner Arabia to the Hejaz and Yemen
          [27.5, 50.5],
          [25.3, 50.3],
          [25.0, 49.0],
          [26.5, 47.5],
          [28.0, 44.0],
          [26.0, 41.5],
          [22.0, 41.5],
          [19.5, 42.5],
          [17.5, 43.8],
          [17.5, 45.5],
          [15.5, 46.0],
          [13.0, 45.5],
          [12.3, 43.8],
          // over the Red Sea to the Habesh coast, Suakin and Egypt
          [15.0, 40.5],
          [15.5, 39.2],
          [18.5, 37.6],
          [20.0, 37.2],
          [22.0, 36.0],
          [22.0, 31.5],
          [22.0, 25.0],
          // the Libyan desert behind Tripoli and Tunis
          [27.0, 25.0],
          [29.0, 18.0],
          [30.5, 10.0],
          [31.0, 3.0],
          [29.0, -1.6],
        ],
        reversed(MOROCCO_ALGIERS).slice(1),
        [
          [36.3, -1.0],
          [37.4, 4.0],
          [37.6, 8.0],
          [37.8, 10.0],
          [37.4, 11.0],
          [35.8, 13.0],
          [35.3, 14.5],
          // round Venetian Crete
          [34.6, 23.3],
          [34.6, 26.6],
          [35.8, 26.6],
          [35.9, 23.3],
          // west of the Morea and Epirus, east of the Venetian Ionian islands
          [36.3, 22.3],
          [36.8, 21.4],
          [37.6, 21.2],
          [38.3, 21.0],
          [38.9, 20.9],
          [39.7, 20.05],
          [40.5, 19.2],
          [41.8, 19.3],
          [42.4, 18.6],
          [42.6, 18.0],
          [43.2, 17.3],
          [43.6, 16.3],
          [44.1, 15.6],
        ],
        reversed(OTTOMAN_FRONTIER).slice(0, -1),
      ),
    ],
  },
  venice: {
    id: 'venice',
    name: 'Венеція',
    labelAt: at(46.0, 10.3),
    territories: [
      outline(
        VENICE_NORTH,
        [
          [45.85, 9.6],
          [45.45, 9.65],
          [45.15, 10.4],
        ],
        VENICE_PAPAL,
        [
          [45.2, 12.9],
          [45.5, 13.4],
        ],
      ),
      // Crete (Candia)
      box(35.75, 23.4, 34.85, 26.4),
    ],
  },
  papalStates: {
    id: 'papalStates',
    name: 'Папська держава',
    labelAt: at(43.25, 12.0),
    territories: [
      outline(
        PAPAL_NAPLES,
        [
          [43.0, 14.5],
          [44.4, 12.9],
        ],
        reversed(VENICE_PAPAL),
        [
          [44.6, 11.0],
          [44.1, 11.6],
          [43.6, 12.1],
          [42.9, 11.8],
          [42.35, 11.35],
          [41.6, 11.9],
          [41.1, 12.9],
        ],
      ),
    ],
  },
  genoa: {
    id: 'genoa',
    name: 'Генуя',
    labelAt: at(42.25, 9.15),
    territories: [
      outline([
        [43.79, 7.6],
        [44.1, 7.7],
        [44.3, 8.2],
        [44.5, 8.7],
        [44.6, 9.0],
        [44.45, 9.5],
        [44.2, 9.95],
        [44.0, 10.0],
        [43.6, 8.5],
        [43.7, 7.55],
      ]),
      // Corsica
      box(43.1, 8.4, 41.33, 9.7),
    ],
  },
  denmark: {
    id: 'denmark',
    name: 'Данія',
    labelAt: at(56.2, 9.1),
    territories: [
      // Denmark with Scania, Bornholm and Norway
      outline(
        SCHLESWIG,
        [
          [54.5, 11.5],
          [54.9, 14.0],
          [54.9, 15.4],
          [55.6, 15.5],
          [55.9, 16.0],
        ],
        DENMARK_SWEDEN,
        NORWAY_SWEDEN.slice(1),
        LAPLAND,
        [
          // round the North Cape
          [70.3, 31.5],
          [72.0, 31.5],
          [72.0, 10.0],
          [67.0, 10.0],
          [64.0, 6.0],
          [62.0, 3.5],
          [59.4, 4.0],
          [57.5, 6.5],
          [57.0, 7.5],
          [56.0, 7.6],
          [55.0, 7.8],
          [54.35, 8.2],
        ],
      ),
      // Gotland
      box(58.0, 18.0, 56.85, 19.4),
      // Iceland and the Faroes
      box(66.8, -25.0, 63.0, -13.0),
      box(62.5, -7.8, 61.3, -6.2),
    ],
  },
  sweden: {
    id: 'sweden',
    name: 'Швеція',
    labelAt: at(57.4, 14.9),
    territories: [
      // Sweden with Estonia
      outline(
        NORWAY_SWEDEN,
        LAPLAND,
        [
          // Finland, the eastern half of the realm
          [68.5, 29.0],
          [67.0, 30.0],
          [64.0, 30.5],
          [62.0, 31.5],
          [60.6, 28.8],
          [59.4, 28.5],
          [57.9, 28.2],
        ],
        reversed(POLAND_SWEDEN).slice(1),
        [
          [58.0, 24.0],
          [58.3, 20.2],
          [57.2, 19.9],
          [56.6, 19.5],
          [56.0, 17.2],
          [56.0, 16.0],
        ],
        reversed(DENMARK_SWEDEN).slice(0, -1),
      ),
    ],
  },
  morocco: {
    id: 'morocco',
    name: 'Марокко',
    labelAt: at(33.0, -5.0),
    territories: [
      outline(MOROCCO_ALGIERS, [
        // south over the desert road the Saadians took to Timbuktu (1591)
        [24.0, -0.5],
        [19.5, 1.0],
        [16.8, 1.8],
        [15.2, 0.5],
        [14.6, -3.0],
        [15.0, -5.5],
        [16.5, -6.5],
        [20.0, -9.0],
        [21.5, -13.0],
        [23.5, -17.0],
        [29.0, -12.0],
        [32.0, -11.0],
        [35.85, -6.3],
        [35.88, -5.4],
        [35.4, -4.0],
        [35.3, -2.6],
      ]),
    ],
  },
  ...WORLD_STATES,
} as const satisfies Record<StateId, HistoricState>

/**
 * States the map leaves out (the owner's choice): their lands show as no
 * one's, without a tint, arms or name. The game still knows them, so a port
 * there has an owner for the rules.
 */
export const UNMAPPED_STATES: readonly StateId[] = ['muscovy']

/** The states the map draws, in STATE_IDS order. */
export const MAPPED_STATE_IDS: readonly StateId[] = STATE_IDS.filter(
  (stateId) => !UNMAPPED_STATES.includes(stateId),
)

/** Seats of government around 1600 that fall inside the map. */
export const CAPITALS: readonly Capital[] = [
  { name: 'Мадрид', position: at(40.42, -3.7), stateId: 'spain' },
  { name: 'Париж', position: at(48.86, 2.35), stateId: 'france' },
  { name: 'Лондон', position: at(51.51, -0.13), stateId: 'england' },
  { name: 'Единбург', position: at(55.95, -3.19), stateId: 'scotland' },
  { name: 'Прага', position: at(50.08, 14.42), stateId: 'empire' },
  { name: 'Гаага', position: at(52.08, 4.3), stateId: 'dutchRepublic' },
  { name: 'Варшава', position: at(52.23, 21.01), stateId: 'poland' },
  { name: 'Стамбул', position: at(41.01, 28.98), stateId: 'ottoman' },
  { name: 'Венеція', position: at(45.44, 12.33), stateId: 'venice' },
  { name: 'Рим', position: at(41.9, 12.5), stateId: 'papalStates' },
  { name: 'Копенгаген', position: at(55.68, 12.57), stateId: 'denmark' },
  { name: 'Стокгольм', position: at(59.33, 18.07), stateId: 'sweden' },
  { name: 'Марракеш', position: at(31.63, -7.99), stateId: 'morocco' },
]

/**
 * Whose port it is around 1600. Lisbon and Madeira answer to Madrid while
 * the crowns of Spain and Portugal are joined (1580–1640).
 */
export const PORT_STATE = {
  lisbon: 'spain',
  antwerp: 'spanishNetherlands',
  genoa: 'genoa',
  gdansk: 'poland',
  madeira: 'spain',
  alexandria: 'ottoman',
  amsterdam: 'dutchRepublic',
  london: 'england',
  seville: 'spain',
  venice: 'venice',
  marseille: 'france',
  lubeck: 'empire',
  bergen: 'denmark',
  istanbul: 'ottoman',
  angra: 'spain',
  ribeiraGrande: 'spain',
  elmina: 'spain',
  arkhangelsk: 'muscovy',
  havana: 'spain',
  veracruz: 'spain',
  cartagena: 'spain',
  salvador: 'spain',
  recife: 'spain',
  mozambique: 'spain',
  mocha: 'ottoman',
  hormuz: 'spain',
  surat: 'mughal',
  goa: 'spain',
  cochin: 'spain',
  colombo: 'spain',
  malacca: 'spain',
  bantam: 'banten',
  ambon: 'spain',
  // A Portuguese city on Ming land: the senate paid the mandarins ground rent.
  macao: 'spain',
  nagasaki: 'japan',
  manila: 'spain',
  acapulco: 'spain',
} as const satisfies Record<PortId, StateId>
