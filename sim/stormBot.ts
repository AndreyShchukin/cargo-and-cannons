import { createRng } from '../src/engine/rng.ts'
import { STORM_SHIP } from '../src/data/stormGame.ts'
import {
  startStorm,
  stepStorm,
  wavesAhead,
  type StormHelm,
  type StormRun,
} from '../src/engine/stormGame.ts'

/** Plain players at the helm in a storm, to weigh how hard it is. */

const DT = 1 / 60

/** `sees`: seconds before a wave strikes that they first act on it. */
export type StormBot = { sees: number }

export const stormHelm = (run: StormRun, { sees }: StormBot): StormHelm => {
  const [wave] = wavesAhead(run)
  if (!wave || wave.at - run.time > sees) return { steer: 0, hold: false }
  if (wave.kind === 'beam') return { steer: wave.side, hold: false }
  if (wave.kind === 'giant') return { steer: 0, hold: wave.at - run.time < 0.7 }
  // Ease the helm as the opening comes abeam: she carries her way.
  const off = wave.gap - run.ship.y - (run.ship.heading * STORM_SHIP.speed) / STORM_SHIP.answers
  return { steer: Math.max(-1, Math.min(1, off / 12)), hold: false }
}

export const workStorm = (seed: number, helmOf: (run: StormRun) => StormHelm): StormRun => {
  let run = startStorm(seed)
  while (!run.end) run = stepStorm(run, helmOf(run), DT)
  return run
}

/** A person at the helm, with a person's faults. */
export type Sailor = {
  /** Seconds before a wave strikes that they first act on it, on average; it varies by a third. */
  sees: number
  /** Seconds between what they see and what their hands do. */
  lag: number
  /** How far off they judge the opening, yards. */
  aim: number
  /** Chance that they misread a wave altogether, and do nothing about it. */
  slips: number
  /** Seconds before a giant that they take hold, on average. */
  grips: number
}

/** From a first storm to a practised hand. */
export const SAILORS = {
  first: { sees: 1.9, lag: 0.35, aim: 12, slips: 0.3, grips: 0.7 },
  learning: { sees: 2.4, lag: 0.28, aim: 9, slips: 0.13, grips: 0.8 },
  steady: { sees: 2.8, lag: 0.22, aim: 6, slips: 0.05, grips: 0.8 },
  master: { sees: 3.3, lag: 0.18, aim: 3, slips: 0.01, grips: 0.8 },
} as const satisfies Record<string, Sailor>

/** Steers as by keys, hard over or not at all, from what was seen `lag` seconds ago. */
export const sailorAtHelm = (seed: number, sailor: Sailor): ((run: StormRun) => StormHelm) => {
  const rng = createRng(seed * 7 + 3)
  const spread = () => rng() + rng() - 1
  const minds = Array.from({ length: 40 }, () => ({
    slips: rng() < sailor.slips,
    sees: sailor.sees * (1 + spread() / 3),
    aim: spread() * sailor.aim * 1.6,
    grips: Math.max(0.1, sailor.grips + spread() * 0.6),
  }))
  const seen: StormRun[] = []
  return (now) => {
    seen.push(now)
    const run = seen[Math.max(0, seen.length - 1 - Math.round(sailor.lag / DT))] ?? now
    const [wave] = wavesAhead(run)
    const mind = wave && minds[wave.id]
    // They know the rhythm, so only the hand is late, not the clock.
    const left = wave ? wave.at - run.time : Infinity
    if (!wave || !mind || mind.slips || left > mind.sees) return { steer: 0, hold: false }
    if (wave.kind === 'beam') return { steer: wave.side, hold: false }
    if (wave.kind === 'giant') return { steer: 0, hold: left < mind.grips + sailor.lag }
    const carry = (run.ship.heading * STORM_SHIP.speed) / STORM_SHIP.answers
    const off = wave.gap + mind.aim - run.ship.y - carry
    return { steer: Math.abs(off) < 5 ? 0 : Math.sign(off), hold: false }
  }
}
