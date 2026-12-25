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
