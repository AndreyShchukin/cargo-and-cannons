import { it } from 'vitest'
import type { PortId } from '../src/data/ports.ts'
import { shipSpeedWith } from '../src/engine/crew.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { barOffer, newsHere, usualRun } from '../src/state/bar.ts'
import {
  createGame,
  passDay,
  sailTo,
  toPort,
  weatherStorm,
  type GameState,
} from '../src/state/game.ts'

// What the bar is worth: how often it has something, what the guest's offers bring, how often a bet is won.
// npx vitest run --config sim/vitest.config.ts sim/bar.sim.ts --silent=false   (DAYS=120 SEED=3 SHIP=hoy; a bet is really sailed, so runs are slow: split by seed)
const DAYS = Number(process.env.DAYS ?? 120)
const SEED = Number(process.env.SEED ?? 3)
const mean = (all: readonly number[]) =>
  all.length ? Math.round(all.reduce((sum, each) => sum + each, 0) / all.length) : 0

const CAPTAINS = [
  { name: 'hoy, 1000', gold: 1000, ship: 'hoy' },
  { name: 'fluyt, 8000', gold: 8000, ship: 'fluyt' },
] as const

const dress = (game: GameState, { gold, ship }: (typeof CAPTAINS)[number]): GameState => {
  const { hold, crew } = SHIP_TYPES[ship]
  const hands = { sailors: crew.max }
  return {
    ...game,
    quietUntil: 1e9,
    ship: { ...game.ship, type: ship },
    crew: hands,
    // Fed and healed for any bet: hunger is the captain's own doing, not the bet's.
    stores: { ...game.stores, provisions: 1e4, medicine: 1e3 },
    shipSpeed: shipSpeedWith(hands, ship),
    player: { ...game.player, gold, holdCapacity: hold },
  }
}

/** Sails there, riding out each storm on the way as if left to the crew. */
const arrival = (start: GameState, to: PortId): number | undefined => {
  let game = start
  for (let leg = 0; leg < 10; leg++) {
    const sailed = sailTo(game, toPort(to))
    if (!sailed.ok) return undefined
    game = sailed.state
    if (game.location.kind === 'port') return game.location.portId === to ? game.day : undefined
    if (game.storm) game = weatherStorm(game, game.storm.event)
  }
  return undefined
}

it('what a visit finds', () => {
  for (const captain of CAPTAINS.filter(({ ship }) => !process.env.SHIP || ship === process.env.SHIP)) {
    const ports: PortId[] = ['lisbon', 'amsterdam', 'genoa', 'goa']
    const news: number[] = []
    const lots: number[] = []
    const saved: number[] = []
    const bets: boolean[] = []
    const kinds: Record<string, number> = {}
    let visits = 0
    let usual = 0
    let game = dress(createGame(SEED), captain)
    for (let day = 0; day < DAYS; day++) {
      game = passDay({ ...game, encounter: undefined }).state
      for (const portId of ports) {
        const here = { ...dress(game, captain), location: toPort(portId) }
        visits++
        const best = newsHere(here)[0]?.load
        if (best) news.push(best.net)
        if (!best && usualRun(here)) usual++
        const offer = barOffer(here)
        kinds[offer?.kind ?? 'none'] = (kinds[offer?.kind ?? 'none'] ?? 0) + 1
        if (offer?.kind === 'lot') {
          saved.push(offer.marketPrice - offer.price)
          lots.push(offer.outlet ? offer.outlet.revenue - offer.price : 0)
        }
        if (offer?.kind === 'wager' && day % 3 === 0) {
          const day = arrival(here, offer.wager.portId)
          bets.push(day !== undefined && day <= offer.wager.by)
        }
      }
    }
    console.log(
      captain.name,
      'visits', visits,
      '| news that pays', `${Math.round((news.length / visits) * 100)}%`, 'mean net', mean(news),
      '| usual run', `${Math.round((usual / visits) * 100)}%`,
      '| offers', JSON.stringify(kinds),
      '| lot: saved', mean(saved), 'gross profit at best outlet', mean(lots),
      '| bets', bets.length, 'won', `${Math.round((bets.filter(Boolean).length / Math.max(1, bets.length)) * 100)}%`,
    )
  }
}, 300_000)
