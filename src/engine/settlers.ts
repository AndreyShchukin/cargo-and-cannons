import { PORT_IDS, type PortId } from '../data/ports.ts'
import {
  SETTLER_KINDS,
  SETTLERS_CHANCE,
  SETTLERS_SIZE,
  SETTLERS_STAY_DAYS,
} from '../data/village.ts'
import { createRng, randomInt } from './rng.ts'

/** People who want to start anew on the island; each takes one place in the hold and pays nothing. */
export type Settlers = {
  /** The port and the days they were met in, so that the same people never board twice. */
  id: string
  kind: number
  count: number
}

/** Who looks for a new home in this port's tavern. The same people wait there for some days. */
export const settlersIn = (
  portId: PortId,
  day: number,
  size: { min: number; max: number } = SETTLERS_SIZE,
): Settlers | undefined => {
  const stay = Math.floor(day / SETTLERS_STAY_DAYS)
  const random = createRng(stay * 7867 + PORT_IDS.indexOf(portId) * 60_493 + 2311)
  if (random() >= SETTLERS_CHANCE) return undefined
  return {
    id: `${portId}-${stay}`,
    kind: Math.floor(random() * SETTLER_KINDS.length),
    count: randomInt(random, size.min, size.max),
  }
}

export const settlerCount = (settlers: readonly Settlers[] | undefined): number =>
  (settlers ?? []).reduce((sum, { count }) => sum + count, 0)
