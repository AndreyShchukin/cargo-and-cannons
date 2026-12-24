import { describe, expect, it } from 'vitest'
import { workWreck } from '../sim/adventureBots.ts'
import { BELL, DIVER, DIVES, LAST_BREATH, LOADS, SEA_FLOOR, SHARK } from '../src/data/galleon.ts'
import {
  isInBell,
  kindOf,
  loadsOf,
  startDive,
  stepDive,
  type DiveHelm,
  type DiveRun,
} from '../src/engine/diving.ts'
import { distance } from '../src/engine/roam.ts'

const DT = 1 / 30
const STILL: DiveHelm = { push: { x: 0, y: 0 } }
const start = (over: Partial<Parameters<typeof startDive>[0]> = {}): DiveRun =>
  startDive({ seed: 3, dive: 0, chain: 1, raised: [], ...over })

/** Out on the sand, away from the bell, with no sharks about. */
const outside = (over: Partial<DiveRun['diver']> = {}): DiveRun => {
  const run = start()
  return { ...run, sharks: [], loads: [], diver: { ...run.diver, x: 30, y: 20, ...over } }
}

const play = (run: DiveRun, helm: DiveHelm, seconds: number): DiveRun => {
  let now = run
  for (let i = 0; i < seconds / DT && !now.end; i++) now = stepDive(now, helm, DT)
  return now
}

describe('what lies about the wreck', () => {
  it('lies on the bottom within reach, each load in its own place', () => {
    for (let seed = 0; seed < 40; seed++) {
      const loads = loadsOf(seed)
      expect(loads).toHaveLength(LOADS.chest.count + LOADS.guns.count + LOADS.cabin.count)
      expect(new Set(loads.map(({ x, y }) => `${x},${y}`)).size).toBe(loads.length)
      for (const { x, y, kind } of loads) {
        expect(Math.hypot(x / SEA_FLOOR.x, y / SEA_FLOOR.y)).toBeLessThan(1)
        // There and back on one breath, with a load in hand.
        const way = distance({ x, y }, BELL) - BELL.radius - DIVER.reach
        const time = way / DIVER.speed + LOADS[kind].grab + way / (DIVER.speed * LOADS[kind].pace)
        expect(time, `${kind} at ${x},${y}`).toBeLessThan(DIVER.breath)
      }
    }
  })

  it('does not come back once raised', () => {
    const { loads } = start({ raised: ['chest-0', 'cabin-0'] })
    expect(loads.map(({ id }) => id)).not.toContain('chest-0')
    expect(loads.some(({ id }) => kindOf(id) === 'cabin')).toBe(false)
  })
})

describe('the dive', () => {
  it('goes the same way under the same hands', () => {
    const helm = { push: { x: -0.4, y: -0.8 } }
    expect(play(start(), helm, 8)).toEqual(play(start(), helm, 8))
  })

  it('hauls in a diver out of breath, and leaves the load behind', () => {
    const run = { ...outside({ breath: 1, carrying: 'chest-0' }) }
    const faint = play(run, STILL, 1.2)
    expect(faint.diver.isHauled).toBe(true)
    expect(faint.loads.map(({ id }) => id)).toEqual(['chest-0'])
    const back = play(faint, STILL, 3)
    expect(isInBell(back)).toBe(true)
    expect(back.diver.isHauled).toBe(false)
  })

  it('picks up what the diver stops over and stows it in the bell', () => {
    const run = outside()
    const chest = { id: 'chest-0', kind: 'chest', x: 31, y: 20 } as const
    const held = play({ ...run, loads: [chest] }, STILL, LOADS.chest.grab + 0.2)
    expect(held.diver.carrying).toBe('chest-0')
    const home = play(held, { push: { x: -1, y: -0.1 } }, 5)
    expect(home.stowed).toEqual(['chest-0'])
  })

  it('raises the bell only at the word of a diver who is in it', () => {
    expect(play(outside(), { ...STILL, raise: true }, 1).end).toBeUndefined()
    expect(play(start(), { ...STILL, raise: true }, 1).end).toBe('raised')
  })

  it('is safely over when the air in the bell is spent', () => {
    const run = play({ ...start(), bellAir: 0.5, sharks: [] }, STILL, 2)
    expect(run.end).toBe('raised')
  })

  it('loses the bell with a worn chain, and a diver far off with little breath', () => {
    const worn = { ...outside({ breath: LAST_BREATH - 1 }), chain: 0.0001 }
    expect(play(worn, STILL, 1)).toMatchObject({ end: 'parted', drowned: true })
    const fresh = { ...outside({ breath: DIVER.breath }), chain: 0.0001 }
    expect(play(fresh, STILL, 1)).toMatchObject({ end: 'parted', drowned: false })
  })

  it('wears the chain faster with bronze in the bell', () => {
    const light = play({ ...start(), sharks: [] }, STILL, 5)
    const heavy = play({ ...start(), sharks: [], stowed: ['guns-0', 'guns-1'] }, STILL, 5)
    expect(heavy.chain).toBeLessThan(light.chain)
  })

  it('lets a shark be dodged: it goes where it faced', () => {
    const run = outside({ x: 20, y: 0, carrying: 'chest-0' })
    const [shark] = start().sharks
    if (!shark) throw new Error('no shark')
    const charging = {
      ...shark,
      x: 32,
      y: 0,
      heading: Math.PI,
      mood: 'charging' as const,
      since: 0,
    }
    const hit = play({ ...run, sharks: [charging] }, STILL, SHARK.chargeSeconds)
    expect(hit.diver.carrying).toBeUndefined()
    const aside = { push: { x: 0, y: 1 }, spurt: true }
    const missed = play({ ...run, sharks: [charging] }, aside, SHARK.chargeSeconds)
    expect(missed.diver.carrying).toBe('chest-0')
  })
})

describe('the whole wreck', () => {
  const seeds = Array.from({ length: 24 }, (_, i) => i * 977 + 5)
  const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

  it('gives a good hand most of her, and a poor one still a fair part', () => {
    const good = seeds.map((seed) => workWreck(seed, { stopAt: 0.25, dodges: true, skill: 1 }))
    const poor = seeds.map((seed) => workWreck(seed, { stopAt: 0.3, dodges: false, skill: 0.6 }))
    const goodShare = mean(good.map(({ share }) => share))
    const poorShare = mean(poor.map(({ share }) => share))
    expect(goodShare).toBeGreaterThan(0.75)
    expect(goodShare).toBeLessThan(1.1)
    expect(poorShare).toBeGreaterThan(0.25)
    expect(poorShare).toBeLessThan(goodShare)
  })

  it('punishes the greedy', () => {
    const greedy = seeds.map((seed) => workWreck(seed, { stopAt: 0, dodges: true, skill: 1 }))
    const parted = greedy.filter(({ parted: lost }) => lost).length / seeds.length
    expect(parted).toBeGreaterThan(0.2)
    expect(DIVES).toBe(3)
  })
})
