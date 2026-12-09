/**
 * Seeded pseudo-random generator (mulberry32).
 * The same seed always yields the same sequence, so game runs are reproducible.
 */
export type Rng = () => number

/** The generator's whole internal state: a 32-bit integer, safe to store in a save. */
export type RngState = number

const STEP = 0x6d2b79f5

const hash = (state: RngState): number => {
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const createRng = (seed: number): Rng => {
  let state = seed >>> 0
  return () => {
    state = (state + STEP) >>> 0
    return hash(state)
  }
}

/**
 * Runs `run` with a generator that continues from `state` and returns its
 * result together with the state to store for next time.
 */
export const withRng = <T>(state: RngState, run: (rng: Rng) => T): [T, RngState] => {
  let current = state >>> 0
  const rng: Rng = () => {
    current = (current + STEP) >>> 0
    return hash(current)
  }
  const result = run(rng)
  return [result, current]
}

export const randomInt = (rng: Rng, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1))
