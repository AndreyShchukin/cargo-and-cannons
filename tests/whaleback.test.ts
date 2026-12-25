import { describe, expect, it } from 'vitest'
import { workWhale } from '../sim/adventureBots.ts'
import {
  ALL_ARMFULS,
  BLOWHOLE,
  BOAT,
  DAYLIGHT,
  HEWING,
  SINKING,
  WALKER,
  WHALE_BACK,
} from '../src/data/whale.ts'
import { distance } from '../src/engine/roam.ts'
import { startWhale, stepWhale, type WhaleHelm, type WhaleRun } from '../src/engine/whaleback.ts'

const DT = 1 / 30
const IDLE: WhaleHelm = { push: { x: 0, y: 0 } }
const STILL: WhaleHelm = { ...IDLE, still: true }

const play = (run: WhaleRun, helm: WhaleHelm, seconds: number): WhaleRun => {
  let now = run
  for (let i = 0; i < seconds / DT && !now.end; i++) now = stepWhale(now, helm, DT)
  return now
}

/** The captain alone at a spot, no lumps about, the whale neither listening nor spouting for a while. */
const alone = (at: { x: number; y: number }, over: Partial<WhaleRun> = {}): WhaleRun => {
  const run = startWhale(1)
  return {
    ...run,
    mates: [],
    lumps: [],
    listening: { at: 1000, count: 0 },
    spout: { at: 1000, count: 0 },
    captain: { ...run.captain, ...at },
    ...over,
  }
}

describe('the ambergris', () => {
  it('lies on its back, clear of the boat and the blowhole', () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const lump of startWhale(seed).lumps) {
        expect(Math.hypot(lump.x / WHALE_BACK.x, lump.y / WHALE_BACK.y)).toBeLessThan(0.9)
        expect(distance(lump, BOAT)).toBeGreaterThan(BOAT.reach)
        expect(distance(lump, BLOWHOLE)).toBeGreaterThan(4)
      }
    }
  })

  it('takes strokes of the axe when great, and only empty hands can bear it', () => {
    const great = { id: 1, kind: 'great', strokes: HEWING.strokes, x: 1, y: 0 } as const
    const run = alone({ x: 0, y: 0 }, { lumps: [great] })
    const seconds = HEWING.strokes * HEWING.seconds + WALKER.pick + 0.2
    expect(play(run, IDLE, seconds).captain.carrying).toBe(WALKER.carries)
    const laden = { ...run, captain: { ...run.captain, carrying: 1 } }
    expect(play(laden, IDLE, seconds).lumps).toHaveLength(1)
  })

  it('counts only what has reached the boat', () => {
    const run = alone({ x: BOAT.x, y: 5 })
    const laden = { ...run, captain: { ...run.captain, carrying: 2 } }
    expect(laden.stowed).toBe(0)
    expect(play(laden, { push: { x: 0, y: 1 } }, 3).stowed).toBe(2)
  })
})

describe('the whale', () => {
  it('is roused by steps, more so while it listens, and settles in stillness', () => {
    const walk = { push: { x: 1, y: 0 } }
    const quiet = play(alone({ x: -40, y: 0 }), walk, 2).stir
    const heard = play(alone({ x: -40, y: 0 }, { listening: { at: 0, count: 0 } }), walk, 2).stir
    expect(quiet).toBeGreaterThan(0)
    expect(heard).toBeGreaterThan(quiet * 5)
    const calm = play(alone({ x: 0, y: 0 }, { stir: 50, listening: { at: 0, count: 0 } }), STILL, 2)
    expect(calm.stir).toBeLessThan(50)
  })

  it('washes away whoever stands on the blowhole', () => {
    const run = alone(BLOWHOLE, { spout: { at: 0.1, count: 0 } })
    const wet = play({ ...run, captain: { ...run.captain, carrying: 2 } }, IDLE, 0.5)
    expect(wet.captain.carrying).toBe(0)
    expect(distance(wet.captain, BLOWHOLE)).toBeGreaterThanOrEqual(BLOWHOLE.reach)
  })

  it('leaves time to run from the middle of its back, not to stand and wonder', () => {
    const woken = alone({ x: -15, y: 0 }, { stir: 99.99 })
    const run = play(woken, { push: { x: 1, y: 0 } }, 0.1)
    expect(run.wokeAt).toBeDefined()
    expect(play(run, { push: { x: 0.69, y: 0.72 } }, SINKING + 1).end).toBe('left')
    expect(play(run, IDLE, SINKING + 1).end).toBe('swept')
  })

  it('dives at dusk whatever is done', () => {
    const late = alone({ x: -50, y: 0 }, { time: DAYLIGHT - 0.5 })
    expect(play(late, STILL, 1).wokeAt).toBeDefined()
  })

  it('can be left at any time from beside the boat', () => {
    expect(play(startWhale(2), { ...IDLE, leave: true }, 1).end).toBe('left')
    expect(play(alone({ x: -40, y: 0 }), { ...IDLE, leave: true }, 1).end).toBeUndefined()
  })
})

describe('the whole landing', () => {
  const seeds = Array.from({ length: 24 }, (_, i) => i * 977 + 5)
  const shareWith = (bot: Parameters<typeof workWhale>[1]) =>
    seeds.reduce((sum, seed) => sum + workWhale(seed, bot).stowed, 0) / seeds.length / ALL_ARMFULS

  it('rewards those who stand still in time', () => {
    const careful = shareWith({ stopAt: 85, reacts: true, settles: true, skill: 1 })
    const careless = shareWith({ stopAt: 101, reacts: false, settles: false, skill: 1 })
    expect(careful).toBeGreaterThan(0.6)
    expect(careful).toBeLessThan(0.95)
    expect(careless).toBeLessThan(careful * 0.6)
  })
})
