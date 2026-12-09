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
  /** Ottoman towns crown the market dome with a crescent; elsewhere a cross. */
  hasCrescent?: boolean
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
    hasCrescent: true,
  },
  amsterdam: {
    sky: ['#eef0e8', '#d8dccb'],
    hills: 'flat',
    hillColor: '#c2c09c',
    plaster: '#e8dcbf',
    roof: '#5f4c3e',
    wall: '#9c5638',
    isBrick: true,
    isTimbered: true,
    roofline: 'stepped',
    extras: ['windmill'],
  },
  london: {
    sky: ['#ecedea', '#d6d6c8'],
    hills: 'rolling',
    hillColor: '#bdbb98',
    plaster: '#efe6cf',
    roof: '#6a5444',
    wall: '#b0704c',
    isBrick: true,
    isTimbered: true,
    roofline: 'gable',
    extras: ['castle'],
  },
  seville: {
    sky: ['#faf1d6', '#f0d6a0'],
    hills: 'rolling',
    hillColor: '#d2bd8a',
    plaster: '#f4ecd8',
    roof: '#b0623a',
    wall: '#e4d4b0',
    isBrick: false,
    isTimbered: false,
    roofline: 'flat',
    extras: ['palms', 'castle'],
  },
  venice: {
    sky: ['#f6efda', '#e9d8b0'],
    hills: 'flat',
    hillColor: '#c9bb94',
    plaster: '#ecc9a0',
    roof: '#a0583a',
    wall: '#cf9a70',
    isBrick: false,
    isTimbered: false,
    roofline: 'flat',
    extras: ['lighthouse'],
  },
  marseille: {
    sky: ['#f8f0d8', '#ecd6a8'],
    hills: 'mountains',
    hillColor: '#c6b38a',
    plaster: '#f0e2c4',
    roof: '#a65c36',
    wall: '#dcc39a',
    isBrick: false,
    isTimbered: false,
    roofline: 'gable',
    extras: ['castle', 'cypress'],
  },
  lubeck: {
    sky: ['#edefe8', '#d8d7c4'],
    hills: 'flat',
    hillColor: '#c6bd96',
    plaster: '#eadcbc',
    roof: '#7c4a32',
    wall: '#a24e34',
    isBrick: true,
    isTimbered: true,
    roofline: 'stepped',
    extras: [],
  },
  bergen: {
    sky: ['#e9ede8', '#d2d6c8'],
    hills: 'mountains',
    hillColor: '#a9ac8c',
    plaster: '#efe4c8',
    roof: '#5a4a3c',
    wall: '#b56a46',
    isBrick: false,
    isTimbered: true,
    roofline: 'gable',
    extras: [],
  },
  istanbul: {
    sky: ['#f8efd4', '#ecd2a0'],
    hills: 'rolling',
    hillColor: '#ccb88c',
    plaster: '#eedcb6',
    roof: '#9a6a4a',
    wall: '#d4b282',
    isBrick: false,
    isTimbered: false,
    roofline: 'flat',
    extras: ['cypress', 'terraces'],
    hasCrescent: true,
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
