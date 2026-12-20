import { it } from 'vitest'
import { play, type Policy } from './bot.ts'
import { levelOf } from '../src/engine/career.ts'
import type { GameState } from '../src/state/game.ts'
/** Real time of a day at sea at normal speed: MS_PER_DAY in src/ui/useGame.ts. */
const MS_PER_DAY_AT_SEA = 8000

// How long the road to each ship and level takes: game days and an estimate of real play time.
// npx vitest run --config sim/vitest.config.ts sim/pace.sim.ts --silent=false   (SEEDS=1,2,3 DAYS=400)
const SEEDS = (process.env.SEEDS ?? '1,2,3').split(',').map(Number)
const DAYS = Number(process.env.DAYS ?? 400)
const SECONDS_PER_PORT_CALL = Number(process.env.PORT_SECONDS ?? 45)

const trader: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: true,
  allowWar: true,
  cannons: 0,
  officers: true,
  workshops: [],
  // SKILLS=1: a trader's points, rank by rank, as each row opens
  ...(process.env.SKILLS && {
    skills: [
      'haggler',
      'dealer',
      'selfTaught',
      'roomyHold',
      'marketWise',
      'customsFriend',
      'storekeeper',
      'priceSense',
      'wholesaler',
      'thrifty',
      'recruiter',
      'boatswain',
      'cleanHold',
      'pursers',
      'oldSalt',
      'windCatcher',
      'pilot',
      'creditworthy',
      'wellConnected',
      'guild',
      'oceanNavigator',
      'sailMaster',
      'sharpLookout',
      'cartographer',
      'shipwright',
      'insurer',
    ] as const,
  }),
}

const minutes = (seaDays: number, calls: number) =>
  Math.round((seaDays * MS_PER_DAY_AT_SEA) / 60_000 + (calls * SECONDS_PER_PORT_CALL) / 60)

it('pace to ships and levels', () => {
  for (const seed of SEEDS) {
    let s: GameState | undefined
    let sea = 0
    let calls = 0
    const ships: string[] = []
    const levels: string[] = []
    let lastLevel = 1
    const marks = [5, 10, 15, 20, 25, 30, 40, 50, 60]
    for (let day = 10; day <= DAYS; day += 10) {
      const r = play(seed, trader, day, s)
      s = r.state
      sea += r.stats.seaDays
      calls += r.stats.voyages
      for (const b of r.stats.ships)
        ships.push(`${b.type} (${b.how}) d${b.day} ~${minutes(sea, calls)}min`)
      const level = levelOf(s.career)
      for (const m of marks)
        if (lastLevel < m && level >= m) levels.push(`L${m} d${s.day} ~${minutes(sea, calls)}min`)
      lastLevel = level
      if (s.day >= DAYS) break
    }
    console.log(
      `seed ${seed}: day ${s!.day} gold ${Math.round(s!.player.gold)} ship ${s!.ship.type} L${levelOf(s!.career)} sea ${sea}d calls ${calls} ~${minutes(sea, calls)}min`,
    )
    console.log('  ships:', ships.join(' | ') || '-')
    console.log('  levels:', levels.join(' | ') || '-')
  }
}, 6_000_000)
