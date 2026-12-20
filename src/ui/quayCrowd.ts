import type { PortId } from '../data/ports.ts'
import { PORT_STATE, type StateId } from '../data/states.ts'

/** Who walks along each port's quay: the kinds of people, their beats and pace (scene units). */
export type Kind =
  | 'noble'
  | 'lady'
  | 'priest'
  | 'monk'
  | 'merchant'
  | 'sailor'
  | 'soldier'
  | 'porter'
  | 'barrow'
  | 'pasha'
  | 'imam'
  | 'janissary'
  | 'turbanSailor'
  | 'townswoman'

export type Walker = {
  kind: Kind
  /** Where the walk turns back, in scene units along the quay. */
  from: number
  to: number
  /** Seconds for one way. */
  seconds: number
  /** How far through its walk the walker is when the port opens, 0..1. */
  phase: number
  lane: 'street' | 'quay'
}

/** Feet on the paved street in front of the houses, or nearer the water's edge. */
export const LANE_FEET = { street: 409, quay: 423 } as const
/** Nearer people look a touch bigger. */
export const LANE_SCALE = { street: 1, quay: 1.06 } as const
/** The quay ends where the shipyard begins. */
const QUAY_START = 6
const QUAY_END = 856

const EUROPEAN_CROWD = [
  'noble',
  'sailor',
  'lady',
  'barrow',
  'priest',
  'soldier',
  'porter',
  'merchant',
  'monk',
  'sailor',
] as const satisfies readonly Kind[]

const OTTOMAN_CROWD = [
  'pasha',
  'turbanSailor',
  'townswoman',
  'barrow',
  'imam',
  'janissary',
  'porter',
  'merchant',
  'janissary',
  'turbanSailor',
] as const satisfies readonly Kind[]

/** Surat under the Mughals: turbaned sailors, a robed official, a visiting European sailor, no janissaries. */
const MUGHAL_CROWD = [
  'merchant',
  'turbanSailor',
  'townswoman',
  'barrow',
  'porter',
  'imam',
  'pasha',
  'sailor',
  'merchant',
  'turbanSailor',
] as const satisfies readonly Kind[]

/** Japan: townsfolk, porters and merchants, a few Jesuits and Portuguese sailors; no nobles in European dress. */
const JAPANESE_CROWD = [
  'merchant',
  'townswoman',
  'porter',
  'barrow',
  'priest',
  'sailor',
  'porter',
  'townswoman',
  'merchant',
  'monk',
] as const satisfies readonly Kind[]

const CROWDS: Partial<Record<StateId, readonly Kind[]>> = {
  ottoman: OTTOMAN_CROWD,
  mughal: MUGHAL_CROWD,
  // The sultanate of Banten trades with Gujarati and Arab merchants: the same turbaned crowd as Surat.
  banten: MUGHAL_CROWD,
  japan: JAPANESE_CROWD,
}

/** A small fixed pseudo-random sequence, so each port always has the same crowd. */
const seeded = (seed: number) => {
  let state = seed % 2147483647 || 1
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

const seedOf = (portId: PortId) =>
  [...portId].reduce((sum, letter, index) => sum + letter.charCodeAt(0) * (index + 7), 0)

/** Who walks the quay of this port and where. */
export const crowdOf = (portId: PortId): Walker[] => {
  const random = seeded(seedOf(portId))
  const crowd = CROWDS[PORT_STATE[portId]] ?? EUROPEAN_CROWD
  return crowd.map((kind, index) => {
    const span = 260 + random() * (QUAY_END - QUAY_START - 260)
    const start = QUAY_START + random() * (QUAY_END - QUAY_START - span)
    const isLeftward = random() < 0.5
    // About 20 scene units a second is an unhurried stroll; barrows and porters go slower.
    const pace = (kind === 'barrow' || kind === 'porter' ? 13 : 17) + random() * 6
    return {
      kind,
      from: isLeftward ? start + span : start,
      to: isLeftward ? start : start + span,
      seconds: span / pace,
      phase: random(),
      lane: index % 3 === 2 ? 'quay' : 'street',
    }
  })
}
