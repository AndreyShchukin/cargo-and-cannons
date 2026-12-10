import { it } from 'vitest'
import { play, type Policy } from './bot.ts'
import { levelOf } from '../src/engine/career.ts'
// Pace of experience: a trading bot's level at checkpoints. npx vitest run --config sim/vitest.config.ts sim/xp.sim.ts --silent=false
import type { GameState } from '../src/state/game.ts'
const base: Policy = { name: 'trader', pirates: 'flee', tactic: 'gunner', upgrade: true, cannons: 0, officers: true, workshops: [] }
it('xp pace', () => {
  for (const seed of [1, 2, 3]) {
    let s: GameState | undefined
    const line: string[] = []
    for (const days of [10, 20, 30, 45, 60, 90, 120, 180, 240, 365]) {
      s = play(seed, base, days, s).state
      line.push(`d${s.day}:L${levelOf(s.career)}(${s.career.xp})`)
    }
    console.log('seed', seed, line.join(' '))
  }
}, 3_000_000)
