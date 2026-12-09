import { describe, expect, it } from 'vitest'
import { createRng, randomInt, withRng } from '../src/engine/rng.ts'

const take = (seed: number, count: number) => {
  const rng = createRng(seed)
  return Array.from({ length: count }, () => rng())
}

describe('createRng', () => {
  it('repeats the same sequence for the same seed', () => {
    expect(take(42, 5)).toEqual(take(42, 5))
  })

  it('produces different sequences for different seeds', () => {
    expect(take(1, 5)).not.toEqual(take(2, 5))
  })

  it('returns values in [0, 1)', () => {
    for (const value of take(7, 1000)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('randomInt', () => {
  it('stays within inclusive bounds', () => {
    const rng = createRng(3)
    for (let i = 0; i < 1000; i++) {
      const value = randomInt(rng, 5, 10)
      expect(value).toBeGreaterThanOrEqual(5)
      expect(value).toBeLessThanOrEqual(10)
    }
  })
})

describe('withRng', () => {
  it('continues the same sequence as createRng from the stored state', () => {
    const [first, state] = withRng(42, (rng) => [rng(), rng()])
    const [second] = withRng(state, (rng) => [rng(), rng()])
    expect([...first, ...second]).toEqual(take(42, 4))
  })
})
