/**
 * How far out the map is. Up close ('near') it shows every name, the inked
 * coast and the waves; from far out ('world') small names would be too
 * small to read, so only the oceans and great seas are named, in large type.
 */
export type MapTier = 'near' | 'world'

/** Below this many screen pixels per map unit the map counts as far out. */
const NEAR_FROM = 0.7

export const tierOf = (pixelsPerUnit: number): MapTier =>
  pixelsPerUnit < NEAR_FROM ? 'world' : 'near'

/** The most a port or ship mark is enlarged from far out. */
const MAX_MARK_SCALE = 3

/**
 * How much bigger the player's ship and the port dots are drawn than up
 * close, so they still show on the whole world: they grow as the map
 * shrinks below the near tier.
 */
export const markScaleFor = (pixelsPerUnit: number): number =>
  Math.min(MAX_MARK_SCALE, Math.max(1, NEAR_FROM / pixelsPerUnit))
