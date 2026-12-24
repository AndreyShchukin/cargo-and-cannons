import { it } from 'vitest'
import { GOOD_IDS } from '../src/data/goods.ts'
import { BUILDING_IDS, ISLAND_POSITION, WRECK_WOOD } from '../src/data/island.ts'
import { grainWanted, isCampComplete, lacking } from '../src/engine/island.ts'
import { giveGrain, giveToBuilding, landOnIsland, takeWreckWood } from '../src/state/island.ts'
import {
  buyGoods,
  createGame,
  dockedPort,
  fillStoresHere,
  sailDay,
  sellGoods,
  setCourse,
  toPort,
  type GameState,
  type Location,
} from '../src/state/game.ts'
import { netWorth, play, type Policy } from './bot.ts'

// What the camp costs a new captain: the same trader on a hoy, with and without supplying the island.
// npx vitest run --config sim/vitest.config.ts sim/island.sim.ts --silent=false   (SEEDS=1,2 START=lisbon, DAYS=150)
const SEEDS = (process.env.SEEDS ?? '1,2,3,4,5,6').split(',').map(Number)
const DAYS = Number(process.env.DAYS ?? 150)
/** Most of the gold a run may cost, and the days of trade between two runs. */
const SHARE = Number(process.env.SHARE ?? 0.5)
const GAP = Number(process.env.GAP ?? 20)
/** Day of the first run to the island. */
const FIRST = Number(process.env.FIRST ?? 20)
const START = process.env.START === 'madeira' ? 'madeira' : 'lisbon'

const trader: Policy = {
  name: 'trader',
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: false,
  cannons: 0,
  officers: false,
  workshops: [],
  noPirates: true,
  ports: ['madeira', 'lisbon', 'seville'],
}

const sail = (start: GameState, to: Location): GameState => {
  const set = setCourse(start, to)
  if (!set.ok) throw new Error(set.error)
  let state = set.state
  for (let day = 0; state.voyage; day++) {
    if (day > 100) throw new Error(`adrift: ${JSON.stringify(state.stores)}`)
    const { encounter: _, ...safe } = sailDay(state).state
    state = { ...safe, quietUntil: 1e9 }
  }
  return state
}

/** Sells what is aboard and buys what the camp lacks, as far as gold and the hold allow. */
const loadForCamp = (start: GameState): { state: GameState; spent: number } => {
  let state = start
  for (const goodId of GOOD_IDS) {
    if (state.player.cargo[goodId].quantity === 0) continue
    const sold = sellGoods(state, goodId, state.player.cargo[goodId].quantity)
    if (sold.ok) state = sold.state
  }
  const filled = fillStoresHere(state)
  if (filled.ok) state = filled.state
  const { island } = state
  if (!island) throw new Error('no island')
  const wanted = (goodId: 'wood' | 'grain') =>
    BUILDING_IDS.filter((id) => island.sites[id].builtOn === undefined)
      .flatMap((id) => lacking(island, id))
      .filter((need) => need.goodId === goodId)
      .reduce((sum, { units }) => sum + units, 0)
  const before = state.player.gold
  // A sensible captain keeps enough to go on trading.
  const least = before * (1 - SHARE)
  const orders = [
    ['wood', wanted('wood') - (island.wreckTaken ? 0 : WRECK_WOOD)],
    // The camp eats on the way there.
    ['grain', wanted('grain') + grainWanted(island) + 5],
  ] as const
  for (const [goodId, units] of orders)
    for (let n = units; n > 0; n -= 5) {
      const bought = buyGoods(state, goodId, n)
      if (!bought.ok || bought.state.player.gold < least) continue
      state = bought.state
      break
    }
  return { state, spent: before - state.player.gold }
}

const supply = (start: GameState): GameState => {
  let state = landOnIsland(sail(start, { kind: 'sea', at: ISLAND_POSITION })).state
  state = takeWreckWood(state)
  for (const id of BUILDING_IDS) state = giveToBuilding(state, id)
  return giveGrain(state)
}

it('what the camp costs', () => {
  for (const seed of SEEDS) {
    let state = createGame(seed, { startPort: START })
    let spent = 0
    let runs = 0
    let ready: number | undefined
    let next = FIRST
    while (state.day < DAYS) {
      state = play(seed, trader, Math.min(next, DAYS), state).state
      if (state.day >= DAYS) break
      const loaded = loadForCamp(state)
      if (process.env.LOG)
        console.log(
          `  day ${state.day} worth ${netWorth(state)}, spends ${Math.round(loaded.spent)} on ${loaded.state.player.cargo.wood.quantity} wood, ${loaded.state.player.cargo.grain.quantity} grain at ${dockedPort(state)}`,
        )
      spent += loaded.spent
      runs++
      const port = dockedPort(state) ?? 'madeira'
      state = sail(supply(loaded.state), toPort(port === 'seville' ? 'lisbon' : 'madeira'))
      if (state.island && isCampComplete(state.island)) ready ??= state.day
      if (state.island?.winter) break
      next = state.day + GAP
    }
    const winter = state.island?.winter
    // The plain trader's worth on the same day, and the day it was first as rich as the supplied one.
    let plain = createGame(seed, { startPort: START })
    let caughtUp: number | undefined
    while (plain.day < state.day) {
      plain = play(seed, trader, plain.day + 5, plain).state
      if (netWorth(plain) >= netWorth(state)) caughtUp ??= plain.day
    }
    console.log(
      `seed ${seed}: day ${state.day}, supplies ${Math.round(spent)} in ${runs} runs, worth ${netWorth(state)} against ${netWorth(plain)} without the island, ${state.day - (caughtUp ?? state.day)} days behind; camp ready by day ${ready ?? '-'}, hungry days ${winter?.hungryDays ?? '-'}`,
    )
  }
}, 300_000)
