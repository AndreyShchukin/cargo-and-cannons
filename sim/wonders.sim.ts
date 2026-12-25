import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import type { RegionId } from '../src/data/regions.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { levelOf, xpForLevel } from '../src/engine/career.ts'
import { createGame, toPort, type GameState } from '../src/state/game.ts'
import { makeAdventurer } from './adventurer.ts'
import { netWorth, play, type Policy } from './bot.ts'

// The same trader with and without the rare adventures: how much faster the ladder is climbed.
// npx vitest run --config sim/vitest.config.ts sim/wonders.sim.ts --silent=false   (SEEDS=1,2 DAYS=1500 GUNS=1 WITH=0,1 PLAYER=slow OUT=file)
const SEEDS = (process.env.SEEDS ?? '1').split(',').map(Number)
const DAYS = Number(process.env.DAYS ?? 1500)
const GUNS = Number(process.env.GUNS ?? 1)
const WITH = (process.env.WITH ?? '0,1').split(',').map(Number)
const STEP = 25

const trader: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: true,
  allowWar: true,
  cannons: GUNS,
  officers: true,
  workshops: [],
  // PLAYER=slow: plans one leg ahead with the prices last seen, closer to a live player
  // REGIONS=atlantic,...: where to trade, for a captain who keeps to the ocean
  ...(process.env.REGIONS && { regions: process.env.REGIONS.split(',') as RegionId[] }),
  ...(process.env.PLAYER === 'slow' && { seen: true, myopic: true }),
}

// OCEAN=1: begins as a captain of level 12 with an armed fluyt, trading among the Atlantic ports only.
const armedFluyt = (seed: number): GameState => {
  const game = createGame(seed)
  const { hold, hull, crew } = SHIP_TYPES.fluyt
  return {
    ...game,
    location: toPort('madeira'),
    career: { ...game.career, xp: xpForLevel(12) },
    player: { ...game.player, gold: 30_000, holdCapacity: hold },
    ship: { ...game.ship, type: 'fluyt', hull, cannons: 12 },
    crew: { ...game.crew, sailors: crew.min },
  }
}

it('with and without wonders', () => {
  for (const seed of SEEDS)
    for (const hunts of WITH) {
      const began = Date.now()
      const adventurer = makeAdventurer()
      const policy: Policy = hunts ? { ...trader, adventurer } : trader
      let state = process.env.OCEAN ? armedFluyt(seed) : undefined
      let sea = 0
      let calls = 0
      const ships: { type: string; day: number; sea: number; calls: number }[] = []
      const detours: { day: number; days: number }[] = []
      const track: { day: number; sea: number; calls: number; level: number; worth: number }[] = []
      for (let day = STEP; day <= DAYS; day += STEP) {
        if (state && state.day >= day) continue
        const leg = play(seed, policy, day, state)
        state = leg.state
        sea += leg.stats.seaDays
        calls += leg.stats.voyages
        detours.push(...leg.stats.detours)
        for (const { type } of leg.stats.ships) ships.push({ type, day: state.day, sea, calls })
        track.push({
          day: state.day,
          sea,
          calls,
          level: levelOf(state.career),
          worth: netWorth(state),
        })
      }
      const last = track[track.length - 1]
      const result = {
        seed,
        hunts,
        detours,
        ships,
        track,
        ledger: adventurer.ledger,
        relics: state?.career.relics,
      }
      if (process.env.OUT)
        writeFileSync(`${process.env.OUT}-${seed}-${hunts}.json`, JSON.stringify(result))
      console.log(
        `seed ${seed} ${hunts ? 'with' : 'without'}: day ${last?.day} sea ${last?.sea} L${last?.level} worth ${last?.worth} ship ${state?.ship.type} (${Object.keys(SHIP_TYPES).length} types), ${adventurer.ledger.length} ventures, ${Math.round((Date.now() - began) / 1000)} s`,
      )
      if (hunts)
        console.log(
          adventurer.ledger
            .map(
              (v) => `d${v.day} L${v.level} ${v.what} ${v.gold} ${v.relic ?? ''} ${v.note ?? ''}`,
            )
            .join('\n'),
        )
    }
}, 6_000_000)
