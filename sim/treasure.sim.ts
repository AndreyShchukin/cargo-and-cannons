import { it } from 'vitest'
import { GOODS } from '../src/data/goods.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { TREASURE_VALUE, type PartyId } from '../src/data/treasure.ts'
import { digLayer, findMap, isDigOver, type Dig } from '../src/engine/treasure.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { createGame, sailTo, toPort, type GameState } from '../src/state/game.ts'

// How often a treasure map turns up in the real game, how far it leads, and what a chest brings home.
// npx vitest run --config sim/vitest.config.ts sim/treasure.sim.ts --silent=false   (SEEDS=1,2; ~40 s a seed)
const SEEDS = (process.env.SEEDS ?? '1,2').split(',').map(Number)
const mean = (all: readonly number[]) => all.reduce((sum, each) => sum + each, 0) / all.length

it('how often a map turns up', () => {
  const found: number[] = []
  const sources: Record<string, number> = {}
  for (const seed of SEEDS) {
    // A trader shuttling between two ports, with pirates left out of it.
    let game: GameState = { ...createGame(seed), quietUntil: 1e9 }
    let days = 0
    while (!game.wonders?.map && days < 2000) {
      const before = game.day
      const at = game.location.kind === 'port' ? game.location.portId : 'lisbon'
      const outcome = sailTo(
        {
          ...game,
          encounter: undefined,
          player: { ...game.player, gold: 5000 },
          stores: { ...game.stores, provisions: createGame(1).stores.provisions },
          ship: { ...game.ship, hull: createGame(1).ship.hull },
          crew: createGame(1).crew,
        },
        toPort(at === 'lisbon' ? 'antwerp' : 'lisbon'),
      )
      if (!outcome.ok) throw new Error(outcome.error)
      game = outcome.state
      days += game.day - before
    }
    found.push(days)
    const source = game.wonders?.map?.source ?? 'none'
    sources[source] = (sources[source] ?? 0) + 1
  }
  console.log(
    'sea days to a map: mean',
    Math.round(mean(found)),
    'min',
    Math.min(...found),
    'max',
    Math.max(...found),
    found,
    sources,
  )
}, 300_000)

it('what a chest brings home', () => {
  const maps = Array.from(
    { length: 20 },
    (_, seed) => findMap(PORT_POSITIONS.lisbon, seed, 'bottle')!,
  )
  const miles = maps.map(({ offing }) => findSeaPath(PORT_POSITIONS.lisbon, offing)!.distance)
  console.log(
    'miles there by sea: mean',
    Math.round(mean(miles)),
    'max',
    Math.round(Math.max(...miles)),
  )
  for (const { level } of TREASURE_VALUE)
    for (const party of ['few', 'many'] as PartyId[]) {
      const digs = Array.from({ length: 4000 }, (_, seed) => {
        let dig: Dig = { party, days: 0, gold: 0, goods: [] }
        while (!isDigOver(dig))
          dig = digLayer({ ...maps[0]!, seed }, dig, {
            level,
            relics: [],
            holdSpace: 60,
            spareHands: 9,
            boarding: 1,
          })
        return dig
      })
      const worth = digs.map(
        ({ gold, goods }) =>
          gold + goods.reduce((sum, lot) => sum + lot.quantity * GOODS[lot.goodId].basePrice, 0),
      )
      const share = (count: number) => `${Math.round((count / digs.length) * 100)}%`
      console.log(
        `level ${level}+ ${party}: mean ${Math.round(mean(worth))} ducats, relic ${share(digs.filter(({ relic }) => relic).length)}, driven off ${share(digs.filter(({ ambush }) => ambush?.held === false).length)}`,
      )
    }
}, 60_000)
