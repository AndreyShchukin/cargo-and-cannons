import type { ShipTypeId } from '../../data/ships.ts'

export type Rig = 'square' | 'lateen' | 'gaff' | 'junk'

export type Mast = {
  /** Along the hull, from the stern (negative) to the bow. */
  x: number
  height: number
  rig: Rig
  /** Square sails stacked on the mast. */
  tiers?: number
}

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
  },
  dhow: {
    half: 12,
    deck: 3,
    stern: { height: 5.5, length: 4 },
    bow: { height: 3, length: 3 },
    masts: [
      { x: -3, height: 15, rig: 'lateen' },
      { x: 4, height: 20, rig: 'lateen' },
    ],
    bowsprit: false,
    gunPorts: 1,
    oars: 0,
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
  },
  galizabra: {
    half: 14,
    deck: 4,
    stern: { height: 7, length: 5 },
    bow: { height: 4.5, length: 2 },
    masts: [
      { x: -8, height: 16, rig: 'lateen' },
      { x: 0, height: 24, rig: 'square', tiers: 2 },
      { x: 7.5, height: 20, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 4,
    oars: 0,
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
  },
  xebec: {
    half: 15,
    deck: 3,
    stern: { height: 4.5, length: 4 },
    bow: { height: 3.5, length: 2 },
    masts: [
      { x: -8, height: 15, rig: 'lateen' },
      { x: 1, height: 21, rig: 'lateen' },
      { x: 9, height: 15, rig: 'lateen' },
    ],
    bowsprit: true,
    gunPorts: 5,
    oars: 0,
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
  },
  nava: {
    half: 16,
    deck: 5,
    stern: { height: 11, length: 6 },
    bow: { height: 9, length: 4 },
    masts: [
      { x: -9, height: 18, rig: 'lateen' },
      { x: 0, height: 26, rig: 'square', tiers: 2 },
      { x: 9, height: 20, rig: 'square', tiers: 1 },
    ],
    bowsprit: true,
    gunPorts: 3,
    oars: 0,
  },
  galleon: {
    half: 17,
    deck: 5,
    stern: { height: 11, length: 6 },
    bow: { height: 7, length: 3 },
    masts: [
      { x: -12, height: 17, rig: 'lateen' },
      { x: -5, height: 21, rig: 'lateen' },
      { x: 1, height: 29, rig: 'square', tiers: 3 },
      { x: 9.5, height: 23, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 7,
    oars: 0,
  },
  carrack: {
    half: 18,
    deck: 5.5,
    stern: { height: 13, length: 7 },
    bow: { height: 12, length: 5 },
    masts: [
      { x: -13, height: 18, rig: 'lateen' },
      { x: -6, height: 21, rig: 'lateen' },
      { x: 1, height: 30, rig: 'square', tiers: 3 },
      { x: 10, height: 24, rig: 'square', tiers: 2 },
    ],
    bowsprit: true,
    gunPorts: 5,
    oars: 0,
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
  },
} as const satisfies Record<ShipTypeId, Build>

/** How much room a ship takes in profile: half her length, the deck and the tallest masthead. */
export type ShipSize = { half: number; deck: number; height: number; gunPorts: number }

export const shipSize = (type: ShipTypeId): ShipSize => {
  const b: Build = BUILDS[type]
  const height = b.masts.reduce((top, mast) => Math.max(top, mast.height), 0)
  return { half: b.half, deck: b.deck, height, gunPorts: b.gunPorts }
}
