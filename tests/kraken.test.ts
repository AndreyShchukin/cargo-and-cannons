import { describe, expect, it } from 'vitest'
import { play, STEP, steer } from '../sim/krakenBot.ts'
import { ARMS, ARM_SECONDS, LASH, SLAM } from '../src/data/kraken.ts'
import {
  armsLost,
  grippingArm,
  isUnderBlow,
  lashOf,
  startKraken,
  stepKraken,
  type Arm,
  type KrakenFight,
  type KrakenHelm,
} from '../src/engine/kraken.ts'

const setup = {
  ship: { type: 'fluyt', hull: 110, cannons: 12 },
  sailors: 36,
  speed: 100,
  seed: 7,
} as const

const idle: KrakenHelm = { rudder: 0 }

const until = (
  start: KrakenFight,
  done: (fight: KrakenFight) => boolean,
  helm = idle,
): KrakenFight => {
  let fight = start
  for (let i = 0; i < 30 / STEP && !done(fight) && !fight.end; i++)
    fight = stepKraken(fight, helm, STEP)
  return fight
}

/** One arm alone, everything else gone, doing what the test needs. */
const withArm = (fight: KrakenFight, change: Partial<Arm>): KrakenFight => ({
  ...fight,
  headTurns: ARMS,
  arms: fight.arms.map((arm) =>
    arm.id === 0 ? { ...arm, ...change } : { ...arm, state: 'below', until: 1e9 },
  ),
})

describe('битва з Кракеном', () => {
  it('з одного зерна йде однаково', () => {
    expect(play(startKraken(setup), steer)).toEqual(play(startKraken(setup), steer))
  })

  it('ведений капітаном корабель часом перемагає, а кинутий напризволяще ні', () => {
    const seeds = Array.from({ length: 12 }, (_, i) => i * 977 + 5)
    const ends = seeds.map((seed) => play(startKraken({ ...setup, seed }), steer).end)
    expect(ends.filter((end) => end === 'slain').length).toBeGreaterThanOrEqual(4)
    const left = seeds.map(
      (seed) => play(startKraken({ ...setup, seed }), () => ({ rudder: 0.3 })).end,
    )
    expect(left).not.toContain('slain')
  })

  it('удар калічить корабель під смугою і минає той, що вже відійшов', () => {
    const start = startKraken(setup)
    const blow = { x: 60, y: 0, aim: Math.PI, state: 'rearing', since: 0, until: 0.1 } as const
    const still = { ...start.us, speed: 0, sails: 0, heading: Math.PI / 2 }
    const under = withArm({ ...start, us: still }, blow)
    expect(isUnderBlow({ ...under.arms[0]!, ...blow }, still)).toBe(true)
    const struck = until(under, ({ news }) => news.length > 0, { rudder: 0, sails: 0 })
    expect(struck.news[0]?.kind).toBe('slam')
    expect(struck.us.hull).toBeCloseTo(110 * (1 - SLAM.hull))
    const clear = withArm({ ...start, us: { ...still, y: 90 } }, blow)
    const missed = until(clear, ({ news }) => news.length > 0, { rudder: 0, sails: 0 })
    expect(missed.news[0]?.kind).toBe('missed')
    expect(missed.us.hull).toBe(110)
  })

  it('захоплений корабель стоїть, сокири перерубують щупальце', () => {
    const seized = until(
      startKraken({ ...setup, seized: true }),
      (fight) => grippingArm(fight) !== undefined,
    )
    expect(grippingArm(seized)).toBeDefined()
    const held = until(seized, ({ time }) => time > seized.time + 2)
    expect(held.us.speed).toBeLessThan(1)
    const freed = until(seized, (fight) => armsLost(fight) > 0, { rudder: 0, chop: true })
    expect(armsLost(freed)).toBe(1)
  })

  it('хто рубає під час замаху, того змиває, хто заліг, той цілий', () => {
    const seized = until(
      startKraken({ ...setup, seized: true }),
      (fight) => grippingArm(fight) !== undefined,
    )
    const swept = (helm: KrakenHelm) =>
      until(
        seized,
        ({ news }) => news.some(({ kind }) => kind === 'swept' || kind === 'ducked'),
        helm,
      )
    const start = seized.us.sailors
    expect(swept({ rudder: 0, chop: true }).us.sailors).toBe(start - Math.ceil(LASH.men * 36))
    expect(swept(idle).us.sailors).toBe(start)
  })

  it('замах видно заздалегідь', () => {
    const arm: Arm = { id: 0, x: 0, y: 0, aim: 0, health: 1, state: 'grip', since: 0, until: 99 }
    expect(lashOf(arm, LASH.every - LASH.warning - 0.1)).toBe(0)
    expect(lashOf(arm, LASH.every - LASH.warning / 2)).toBeCloseTo(0.5)
    expect(ARM_SECONDS.rearing).toBeGreaterThan(1)
  })

  it('голова виринає після двох відрубаних щупалець', () => {
    const none = until(startKraken(setup), ({ time }) => time > 2)
    expect(none.head.state).toBe('below')
    const two = until(startKraken({ ...setup, armsLost: 2 }), ({ head }) => head.state === 'up')
    expect(two.head.state).toBe('up')
    expect(two.headTurns).toBe(1)
  })

  it('рани голови вбивають Кракена', () => {
    const up = until(startKraken({ ...setup, armsLost: 2 }), ({ head }) => head.state === 'up')
    const weak = { ...up, head: { ...up.head, health: 0.1 } }
    expect(play(weak, steer).end).toBe('slain')
  })
})
