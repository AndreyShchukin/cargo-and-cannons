import type { ShipTypeId } from '../../data/ships.ts'

export type Rig = 'square' | 'lateen' | 'gaff' | 'junk'

export type Mast = {
  /** Along the hull, from the stern (negative) to the bow. */
  x: number
  height: number
  rig: Rig
  /** Square sails stacked on the mast. */
  tiers?: number
  /** Degrees the mast leans forward, as on dhows and xebecs. */
  rake?: number
}

/** How the stem meets the sea: each kind of ship has her own. */
export type BowStyle =
  /** Plain raked stem. */
  | 'plain'
  /** Full, rounded apple bow of the Low Countries. */
  | 'round'
  /** Galleon-style beakhead jutting forward under the bowsprit. */
  | 'beak'
  /** Long, sharply raked prow of the Indian Ocean. */
  | 'raked'
  /** Raked prow ending in a slim spur, as on Barbary xebecs. */
  | 'spur'
  /** Galley ram at the waterline. */
  | 'ram'
  /** Flat, square-ended Chinese bow. */
  | 'bluff'
  /** Towering forecastle overhanging the stem, as on carracks. */
  | 'castle'

export type SternStyle =
  /** Flat transom, square-sterned. */
  | 'transom'
  /** Pear-shaped round stern with a narrow, tucked-in upper works. */
  | 'round'
  /** High stern overhanging the water: junks, dhows and xebecs. */
  | 'overhang'

/** The shape of one type of ship, drawn facing east with the waterline at y = 0. */
export type Build = {
  /** Half the length of the hull at the deck. */
  half: number
  /** Height of the main deck above the water. */
  deck: number
  /** Raised stern and bow castles: how high, and how far they reach along the hull. */
  stern: { height: number; length: number }
  bow: { height: number; length: number }
  masts: readonly Mast[]
  bowsprit: boolean
  gunPorts: number
  oars: number
  /** A rounded, pear-shaped stern, as on Dutch fluyts and Baltic hulks. */
  roundStern?: boolean
  /** How far the ends of the deck rise above its middle. */
  sheer: number
  stem: BowStyle
  sternStyle: SternStyle
  /** Small square sail slung under the bowsprit. */
  spritsail?: boolean
  /** Triangular headsail to the bowsprit, as on small Dutch coasters. */
  jib?: boolean
  /** Dutch leeboard hung on the side, for shallow waters. */
  leeboard?: boolean
  /** Painted eye on the bow, as Chinese ships carried. */
  oculus?: boolean
  /** Lit windows in the stern castle. */
  sternWindows?: number
  /** A railed stern gallery, as on the great Spanish ships. */
  gallery?: boolean
  /** Sails of woven matting rather than canvas. */
  matting?: boolean
  /** Small ports for sweeps along the side, as on xebecs. */
  sweepPorts?: number
}

export const BUILDS = {
  hoy: {
    half: 11,
    deck: 3.5,
    stern: { height: 5, length: 4 },
    bow: { height: 4, length: 2 },
    masts: [{ x: 1, height: 17, rig: 'gaff' }],
    bowsprit: true,
    gunPorts: 0,
    oars: 0,
    sheer: 1.6,
    stem: 'round',
    sternStyle: 'round',
    jib: true,
    leeboard: true,
    sternWindows: 1,
  },
  caravel: {
    half: 13,
    deck: 4,
    stern: { height: 7.5, length: 6 },
    bow: { height: 4.5, length: 2 },
    masts: [
      { x: -7, height: 15, rig: 'lateen' },
      { x: 0, height: 21, rig: 'lateen' },
      { x: 6.5, height: 17, rig: 'square', tiers: 1 },
    ],
    bowsprit: false,
    gunPorts: 2,
    oars: 0,
    sheer: 1.6,
    stem: 'plain',
    sternStyle: 'transom',
    sternWindows: 1,
  },
  dhow: {
    half: 12,
    deck: 3,
    stern: { height: 5.5, length: 4 },
    bow: { height: 3, length: 3 },
    masts: [
      { x: -3, height: 15, rig: 'lateen', rake: 6 },
      { x: 4, height: 20, rig: 'lateen', rake: 8 },
    ],
    bowsprit: false,
    gunPorts: 1,
    oars: 0,
    sheer: 2.2,
    stem: 'raked',
    sternStyle: 'overhang',
    sternWindows: 2,
  },
  flyboat: {
    half: 13,
    deck: 4,
    stern: { height: 6, length: 4 },
    bow: { height: 4.5, length: 2 },
    masts: [
      { x: -3, height: 20, rig: 'square', tiers: 2 },
      { x: 6, height: 16, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 0,
    oars: 0,
    roundStern: true,
    sheer: 1.8,
    stem: 'round',
    sternStyle: 'round',
    spritsail: true,
    sternWindows: 2,
  },
  pinnace: {
    half: 14,
    deck: 4.5,
    stern: { height: 8, length: 5 },
    bow: { height: 6, length: 3 },
    masts: [
      { x: -8, height: 16, rig: 'lateen' },
      { x: -0.5, height: 24, rig: 'square', tiers: 2 },
      { x: 7.5, height: 19, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 4,
    oars: 0,
    sheer: 1.4,
    stem: 'beak',
    sternStyle: 'transom',
    spritsail: true,
    sternWindows: 2,
  },
  fluyt: {
    half: 15,
    deck: 4.5,
    stern: { height: 8.5, length: 5 },
    bow: { height: 5, length: 2 },
    masts: [
      { x: -9, height: 16, rig: 'lateen' },
      { x: -1, height: 25, rig: 'square', tiers: 2 },
      { x: 8, height: 20, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 0,
    oars: 0,
    roundStern: true,
    sheer: 2.4,
    stem: 'round',
    sternStyle: 'round',
    spritsail: true,
    sternWindows: 2,
  },
  galizabra: {
    half: 15,
    deck: 3.6,
    stern: { height: 6, length: 4.5 },
    bow: { height: 4.2, length: 2 },
    masts: [
      { x: -8.5, height: 16, rig: 'lateen' },
      { x: 0, height: 24, rig: 'square', tiers: 2 },
      { x: 8, height: 19, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 4,
    oars: 0,
    sheer: 0.8,
    stem: 'spur',
    sternStyle: 'transom',
    sternWindows: 2,
    sweepPorts: 7,
  },
  ghurab: {
    half: 14,
    deck: 4,
    stern: { height: 6.5, length: 5 },
    bow: { height: 3.5, length: 4 },
    masts: [
      { x: -6, height: 17, rig: 'lateen' },
      { x: 1, height: 22, rig: 'square', tiers: 2 },
      { x: 8, height: 15, rig: 'lateen' },
    ],
    bowsprit: true,
    gunPorts: 4,
    oars: 0,
    sheer: 1.8,
    stem: 'raked',
    sternStyle: 'transom',
    sternWindows: 2,
  },
  junk: {
    half: 14,
    deck: 4,
    stern: { height: 8, length: 5 },
    bow: { height: 5.5, length: 3.5 },
    masts: [
      { x: -7, height: 14, rig: 'junk' },
      { x: 0, height: 22, rig: 'junk' },
      { x: 7, height: 17, rig: 'junk' },
    ],
    bowsprit: false,
    gunPorts: 3,
    oars: 0,
    sheer: 3,
    stem: 'bluff',
    sternStyle: 'overhang',
    oculus: true,
    matting: true,
    sternWindows: 2,
  },
  shuinsen: {
    half: 14,
    deck: 4,
    stern: { height: 7.5, length: 5 },
    bow: { height: 4.5, length: 4 },
    masts: [
      { x: -7, height: 15, rig: 'lateen' },
      { x: 0, height: 22, rig: 'junk' },
      { x: 7, height: 17, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 4,
    oars: 0,
    sheer: 2.4,
    stem: 'raked',
    sternStyle: 'overhang',
    spritsail: true,
    matting: true,
    sternWindows: 3,
    gallery: true,
  },
  xebec: {
    half: 15,
    deck: 3,
    stern: { height: 4.5, length: 4 },
    bow: { height: 3.5, length: 2 },
    masts: [
      { x: -8, height: 15, rig: 'lateen', rake: -4 },
      { x: 1, height: 21, rig: 'lateen', rake: 3 },
      { x: 9, height: 15, rig: 'lateen', rake: 10 },
    ],
    bowsprit: true,
    gunPorts: 5,
    oars: 0,
    sheer: 1.6,
    stem: 'spur',
    sternStyle: 'overhang',
    sweepPorts: 6,
    sternWindows: 1,
  },
  hulk: {
    half: 15,
    deck: 5.5,
    stern: { height: 9, length: 5 },
    bow: { height: 7, length: 3 },
    masts: [
      { x: -2, height: 23, rig: 'square', tiers: 2 },
      { x: 7.5, height: 18, rig: 'square', tiers: 1 },
    ],
    bowsprit: false,
    gunPorts: 2,
    oars: 0,
    roundStern: true,
    sheer: 4,
    stem: 'round',
    sternStyle: 'round',
    sternWindows: 1,
  },
  frigate: {
    half: 16,
    deck: 4,
    stern: { height: 6.5, length: 5 },
    bow: { height: 5, length: 2 },
    masts: [
      { x: -9, height: 17, rig: 'lateen' },
      { x: -0.5, height: 26, rig: 'square', tiers: 3 },
      { x: 8.5, height: 21, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 6,
    oars: 0,
    sheer: 1,
    stem: 'beak',
    sternStyle: 'transom',
    spritsail: true,
    sternWindows: 3,
  },
  nava: {
    half: 16,
    deck: 5,
    stern: { height: 11, length: 6 },
    bow: { height: 9, length: 4 },
    masts: [
      { x: -9, height: 21, rig: 'lateen' },
      { x: 0, height: 26, rig: 'square', tiers: 2 },
      { x: 9, height: 20, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 3,
    oars: 0,
    sheer: 2.6,
    stem: 'castle',
    sternStyle: 'round',
    spritsail: true,
    sternWindows: 2,
  },
  galleon: {
    half: 17,
    deck: 5,
    stern: { height: 11, length: 6 },
    bow: { height: 7, length: 3 },
    masts: [
      { x: -12, height: 19, rig: 'lateen' },
      { x: -5, height: 22, rig: 'lateen' },
      { x: 1, height: 29, rig: 'square', tiers: 3 },
      { x: 9.5, height: 23, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 7,
    oars: 0,
    sheer: 1.8,
    stem: 'beak',
    sternStyle: 'transom',
    spritsail: true,
    sternWindows: 3,
    gallery: true,
  },
  carrack: {
    half: 18,
    deck: 5.5,
    stern: { height: 13, length: 7 },
    bow: { height: 12, length: 5 },
    masts: [
      { x: -13, height: 22, rig: 'lateen' },
      { x: -6, height: 24, rig: 'lateen' },
      { x: 1, height: 30, rig: 'square', tiers: 3 },
      { x: 10, height: 24, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 5,
    oars: 0,
    sheer: 3,
    stem: 'castle',
    sternStyle: 'round',
    spritsail: true,
    sternWindows: 3,
    gallery: true,
  },
  galleass: {
    half: 19,
    deck: 4.5,
    stern: { height: 9, length: 5 },
    bow: { height: 8, length: 4 },
    masts: [
      { x: -8, height: 20, rig: 'lateen' },
      { x: 1, height: 25, rig: 'lateen' },
      { x: 10, height: 20, rig: 'lateen' },
    ],
    bowsprit: false,
    gunPorts: 8,
    oars: 11,
    sheer: 0.6,
    stem: 'ram',
    sternStyle: 'transom',
    sternWindows: 3,
  },
} as const satisfies Record<ShipTypeId, Build>

/** How much room a ship takes in profile: half her length, the deck and the tallest masthead. */
export type ShipSize = { half: number; deck: number; height: number; gunPorts: number }

export const shipSize = (type: ShipTypeId): ShipSize => {
  const b: Build = BUILDS[type]
  const height = b.masts.reduce((top, mast) => Math.max(top, mast.height), 0)
  return { half: b.half, deck: b.deck, height, gunPorts: b.gunPorts }
}
