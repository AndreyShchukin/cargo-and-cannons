import { describe, expect, it } from 'vitest'
import { SAILORS, sailorAtHelm, stormHelm, workStorm } from '../sim/stormBot.ts'
import { STORM_COURSE, STORM_ROOM, WAVE_KINDS } from '../src/data/stormGame.ts'
import {
  startStorm,
  stepStorm,
  tollOf,
  type StormHelm,
  type StormRun,
  type Wave,
} from '../src/engine/stormGame.ts'

const DT = 1 / 60
const IDLE: StormHelm = { steer: 0, hold: false }
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 977 + 5)
const STAKE = { hull: 110, hullNow: 110, sailors: 36, goods: 100 }

/** A storm of this one wave, met with the helm held the same way throughout. */
const meet = (wave: Wave, helm: StormHelm, from = 0): StormRun => {
  let run: StormRun = { ...startStorm(1), waves: [wave] }
  run = { ...run, ship: { ...run.ship, y: from } }
  while (run.met.length === 0) run = stepStorm(run, helm, DT)
  return run
}
const isStruck = (run: StormRun) => run.met[0]?.struck

const struckIn = (run: StormRun) => run.met.filter(({ struck }) => struck).length

describe('the waves', () => {
  it('are the same for the same storm, all three kinds shown first', () => {
    for (const seed of SEEDS) {
      const { waves } = startStorm(seed)
      expect(waves).toEqual(startStorm(seed).waves)
      expect(waves).toHaveLength(STORM_COURSE.waves)
      expect(waves.slice(0, 3).map(({ kind }) => kind)).toEqual(WAVE_KINDS)
      for (const wave of waves)
        if (wave.kind === 'breaker')
          expect(Math.abs(wave.gap)).toBeLessThan(STORM_ROOM)
    }
  })

  it('a breaker spares the ship in its opening only', () => {
    const wave = { id: 0, at: 2, kind: 'breaker', gap: 40, half: 20 } as const
    expect(isStruck(meet(wave, IDLE, 40))).toBe(false)
    expect(isStruck(meet(wave, IDLE, 0))).toBe(true)
  })

  it('a beam sea is cut by the bow turned to it', () => {
    const wave = { id: 0, at: 2, kind: 'beam', side: -1 } as const
    expect(isStruck(meet(wave, { steer: -1, hold: false }))).toBe(false)
    expect(isStruck(meet(wave, { steer: 1, hold: false }))).toBe(true)
    expect(isStruck(meet(wave, IDLE))).toBe(true)
  })

  it('a giant needs both a straight course and a firm hold', () => {
    const wave = { id: 0, at: 2, kind: 'giant' } as const
    expect(isStruck(meet(wave, { steer: 0, hold: true }))).toBe(false)
    expect(isStruck(meet(wave, IDLE))).toBe(true)
    expect(isStruck(meet(wave, { steer: 1, hold: true }))).toBe(true)
  })
})

describe('the toll', () => {
  it('is nothing for a storm met well, and that can always be done', () => {
    for (const seed of SEEDS) {
      const run = workStorm(seed, (now) => stormHelm(now, { sees: 3 }))
      expect(struckIn(run)).toBe(0)
      expect(tollOf(run, STAKE)).toEqual({ hull: 0, sailors: 0, goods: 0 })
    }
  })

  it('comes to the worst of a storm left to chance when nothing is done', () => {
    for (const seed of SEEDS) {
      const run = workStorm(seed, () => IDLE)
      expect(struckIn(run)).toBe(STORM_COURSE.waves)
      expect(tollOf(run, STAKE)).toEqual({ hull: 17, sailors: 3, goods: 30 })
    }
  })

  it('takes no man for the first beam sea, and one for each after it', () => {
    const run = workStorm(5, () => IDLE)
    const beams = run.met.filter(({ kind }) => kind === 'beam')
    const after = (count: number) => tollOf({ ...run, met: beams.slice(0, count) }, STAKE)
    expect(after(1)).toMatchObject({ sailors: 0, goods: 0 })
    expect(after(1).hull).toBeGreaterThan(0)
    expect(after(2)).toEqual({ ...after(1), sailors: 1 })
  })

  it('grows with every wave that strikes, however small the loss', () => {
    const run = workStorm(5, () => IDLE)
    const small = { ...STAKE, hull: 60, hullNow: 60, sailors: 8, goods: 12, hullFactor: 0.4 }
    const sum = (count: number) => {
      const { hull, sailors, goods } = tollOf({ ...run, met: run.met.slice(0, count) }, small)
      return hull + sailors + goods
    }
    run.met.forEach((_, i) => expect(sum(i + 1)).toBeGreaterThan(sum(i)))
  })

  it('costs a clumsy hand at the helm less than chance would', () => {
    const tolls = SEEDS.map((seed) =>
      tollOf(workStorm(seed, sailorAtHelm(seed, SAILORS.first)), STAKE),
    )
    const mean = (of: (toll: (typeof tolls)[number]) => number) =>
      tolls.reduce((sum, toll) => sum + of(toll), 0) / tolls.length
    // A storm left to the crew: a tenth of the hull, a tenth of one good, 0.8 of a man.
    expect(mean((toll) => toll.hull)).toBeLessThan(11)
    expect(mean((toll) => toll.sailors)).toBeLessThan(0.8)
    expect(mean((toll) => toll.goods)).toBeLessThan(12)
  })

  it('never takes more than a tenth of a small crew', () => {
    const run = workStorm(5, () => IDLE)
    expect(tollOf(run, { ...STAKE, sailors: 8 }).sailors).toBe(1)
  })

  it('falls on the hull when there is nobody to wash away or nothing in the hold', () => {
    const run = workStorm(5, () => IDLE)
    const bare = { ...STAKE, sailors: 0, goods: 0 }
    expect(tollOf(run, bare)).toEqual({ hull: 17, sailors: 0, goods: 0 })
    const [first] = run.met.filter(({ kind }) => kind === 'giant')
    const once = { ...run, met: first ? [first] : [] }
    expect(tollOf(once, bare).hull).toBeGreaterThan(0)
    expect(tollOf(once, STAKE).hull).toBe(0)
  })

  it('never sinks her, and takes something even of a small lot', () => {
    const run = workStorm(5, () => IDLE)
    expect(tollOf(run, { ...STAKE, hullNow: 4 }).hull).toBe(3)
    expect(tollOf(run, { ...STAKE, goods: 1 }).goods).toBe(1)
  })
})
