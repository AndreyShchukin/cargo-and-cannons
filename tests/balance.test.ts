import { describe, expect, it } from 'vitest'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { WORKSHOPS, type Workshop, type WorkshopId } from '../src/data/workshops.ts'
import {
  buyGoods,
  buyWorkshopHere,
  createGame as newGame,
  passDay,
  sellGoods,
  storeGoodsHere,
  takeGoodsHere,
  toPort,
  type GameState,
} from '../src/state/game.ts'

/**
 * A new game whose pirates leave the ship alone and whose crew is full, so a
 * storm or sickness on the way never leaves her drifting to another port.
 * Other ships stay out of it: they have no say in a workshop's payback, and
 * sailing the whole fleet every day made the test outlast its time limit.
 */
const createGame = (seed: number) => {
  const game = newGame(seed)
  return {
    ...game,
    quietUntil: 1e9,
    crew: { sailors: SHIP_TYPES[game.ship.type].crew.max },
    fleet: [],
  }
}

type Outcome = { ok: true; state: GameState } | { ok: false; error: string }

const done = (outcome: Outcome): GameState => {
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.state
}

const ownerInPort = (workshop: Workshop, seed: number): GameState => {
  // Straight into the workshop's port: the voyage there has no say in its payback.
  const there = { ...createGame(seed), location: toPort(workshop.portId) }
  return done(buyWorkshopHere({ ...there, player: { ...there.player, gold: 10_000 } }, workshop.id))
}

/**
 * The laziest way to run a workshop: stay in its port, buy one full day of
 * input every morning and sell all the output there every evening. Returns
 * the first day the workshop has paid back its price.
 */
const lazyPaybackDay = (workshopId: WorkshopId, seed: number): number | undefined => {
  const workshop: Workshop = WORKSHOPS[workshopId]
  let game = ownerInPort(workshop, seed)
  const goldBefore = game.player.gold + workshop.price
  for (let day = 1; day <= 30; day++) {
    for (const { goodId, perOutput } of workshop.inputs) {
      const input = Math.ceil(workshop.outputPerDay * perOutput)
      game = done(buyGoods(game, goodId, input))
      game = done(storeGoodsHere(game, goodId, input))
    }
    game = passDay(game).state
    const made = game.estate.warehouses[workshop.portId]?.[workshop.output].quantity ?? 0
    game = done(takeGoodsHere(game, workshop.output, made))
    game = done(sellGoods(game, workshop.output, made))
    if (game.player.gold >= goldBefore) return day
  }
  return undefined
}

describe('workshop balance', () => {
  it.each(['distillery', 'sugarMill'] as const)('%s pays back in 5–10 days even when all output is sold at home', (id) => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const day = lazyPaybackDay(id, seed)
      expect(day).toBeGreaterThanOrEqual(5)
      expect(day).toBeLessThanOrEqual(10)
    }
  })
})
