import type { PortId } from '../data/ports.ts'

/** How roofs end: plain gables, Flemish stepped gables, or flat roofs behind a parapet. */
export type Roofline = 'gable' | 'stepped' | 'flat'

export type Hills = 'rolling' | 'mountains' | 'flat' | 'dunes'

/** Landmarks that set one harbour apart from another. */
export type SceneExtra = 'windmill' | 'lighthouse' | 'palms' | 'cypress' | 'castle' | 'terraces'

export type SceneLook = {
  /** Sky gradient, top to horizon: cooler in the north, warmer in the south. */
  sky: readonly [string, string]
  hills: Hills
  hillColor: string
  /** House walls: tavern and market. */
  plaster: string
  roof: string
  /** The warehouse front. */
  wall: string
  isBrick: boolean
  /** Half-timbered tavern, as in the north; plain walls in the south. */
  isTimbered: boolean
  roofline: Roofline
  extras: readonly SceneExtra[]
}

/** Each harbour drawn after its own country: brick and stepped gables in the north, whitewash and palms in the south. */
export const SCENE_LOOKS = {
  lisbon: {
    sky: ['#f8f0da', '#ecd9ae'],
    hills: 'rolling',
    hillColor: '#cdbb92',
    plaster: '#f2ead6',
    roof: '#a85a34',
    wall: '#d8c7a2',
    isBrick: false,
    isTimbered: false,
    roofline: 'gable',
    extras: ['castle'],
  },
  antwerp: {
    sky: ['#eef0e6', '#dcdcc4'],
    hills: 'flat',
    hillColor: '#c4bf9a',
    plaster: '#e8dcbf',
    roof: '#6f5a4a',
    wall: '#a8603e',
    isBrick: true,
    isTimbered: true,
    roofline: 'stepped',
    extras: ['windmill'],
  },
  genoa: {
    sky: ['#f8efd6', '#efd6a6'],
    hills: 'mountains',
    hillColor: '#bfae84',
    plaster: '#e9c58e',
    roof: '#9a5a32',
    wall: '#d9a66c',
    isBrick: false,
    isTimbered: false,
    roofline: 'gable',
    extras: ['lighthouse', 'cypress'],
  },
  gdansk: {
    sky: ['#eef0ea', '#d9d8c6'],
    hills: 'flat',
    hillColor: '#c8bf98',
    plaster: '#ecdfbf',
    roof: '#8a4a2c',
    wall: '#a4583a',
    isBrick: true,
    isTimbered: true,
    roofline: 'stepped',
    extras: [],
  },
  madeira: {
    sky: ['#f6f1dc', '#e3dcb4'],
    hills: 'mountains',
    hillColor: '#a9ae82',
    plaster: '#f4eedf',
    roof: '#a85a34',
    wall: '#ebe2cc',
    isBrick: false,
    isTimbered: false,
    roofline: 'gable',
    extras: ['terraces', 'palms'],
  },
  alexandria: {
    sky: ['#faf0d4', '#efd29c'],
    hills: 'dunes',
    hillColor: '#dcc28c',
    plaster: '#e8d3a4',
    roof: '#c9a66b',
    wall: '#d8b77e',
    isBrick: false,
    isTimbered: false,
    roofline: 'flat',
    extras: ['palms', 'lighthouse'],
  },
} as const satisfies Record<PortId, SceneLook>

/** The skyline of hills behind the town, closed at the quay line. */
export const HILL_PATHS = {
  rolling: 'M0 250 Q90 196 190 222 T390 210 T600 200 T800 214 T1000 196 V320 H0 Z',
  mountains:
    'M0 238 Q50 200 90 176 Q130 150 170 190 Q220 230 260 160 Q300 104 350 150 Q400 196 450 168 Q520 128 580 180 Q630 220 690 150 Q740 96 800 156 Q850 204 910 170 Q960 144 1000 172 V320 H0 Z',
  flat: 'M0 282 Q250 270 500 278 T1000 272 V320 H0 Z',
  dunes: 'M0 272 Q120 252 240 268 T480 262 T720 270 T1000 258 V320 H0 Z',
} as const satisfies Record<Hills, string>
