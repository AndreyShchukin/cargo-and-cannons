import { expect, it, vi } from 'vitest'
import { FIRST_VOYAGES } from '../src/data/firstVoyages.ts'
import { GOOD_IDS } from '../src/data/goods.ts'
import { RUMOUR_PRICE, sailorsIn } from '../src/engine/rumours.ts'
import {
  buyGoods,
  createGame,
  dockedPort,
  hearRumour,
  isDrifting,
  payOffEncounter,
  sailDay,
  sellGoods,
  setCourse,
  START_PORTS,
  toPort,
  type GameState,
} from '../src/state/game.ts'
import { tavernVoyage } from '../src/state/tavern.ts'

// Keep the real world paths across seeds. The UI's 64-entry cache evicts the
// same NPC routes thousands of times over 1,400 independent voyages.
vi.mock(import('../src/engine/navigation.ts'), async (importOriginal) => {
  const navigation = await importOriginal()
  const find = navigation.findSeaPath
  const paths = new Map<string, ReturnType<typeof find>>()
  const findSeaPath: typeof find = (from, to, grid) => {
    if (grid) return find(from, to, grid)
    const key = `${from.lat},${from.lon}>${to.lat},${to.lon}`
    if (!paths.has(key)) paths.set(key, find(from, to))
    return paths.get(key)
  }
  return { ...navigation, findSeaPath }
})

const step = (result: { ok: true; state: GameState } | { ok: false; error: string }) => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

it('keeps the first table in sync with the best affordable opening lot per day', () => {
  const routes: typeof FIRST_VOYAGES = {}
  for (const startPort of START_PORTS) {
    const game = createGame(1, { startPort })
    let best = 0
    for (const to of START_PORTS) {
      if (startPort === to) continue
      // Counterfactual: what would we quote if these sailors were at the first table?
      const offer = tavernVoyage(
        {
          ...game,
          player: { ...game.player, gold: game.player.gold - RUMOUR_PRICE },
          seenMarkets: { [to]: { day: game.day, stocks: game.market[to] } },
        },
        to,
      )
      if (offer?.tip && offer.tip.net / offer.days > best) {
        best = offer.tip.net / offer.days
        routes[startPort] = to
      }
    }
  }
  expect(FIRST_VOYAGES).toEqual(routes)
})

it('gets at least 90 of 100 new captains to port without drifting from each start', () => {
  const runs = 100
  const stats = START_PORTS.map((from) => {
    const [to] = sailorsIn(from, 1)
    let arrived = 0
    let profitable = 0
    let hungry = 0
    for (let seed = 1; seed <= runs; seed++) {
      const start = createGame(seed, { startPort: from })
      let game = step(hearRumour(start, to))
      const tip = tavernVoyage(game, to)?.tip
      if (!tip) throw new Error(`No profitable opening lot from ${from} to ${to}`)
      game = step(buyGoods(game, tip.goodId, tip.quantity))
      game = step(setCourse(game, toPort(to)))
      let starved = false
      while (game.voyage && game.day <= 180) {
        const day = sailDay(game)
        starved ||= !!day.starved
        game = day.state
        if (game.encounter) game = step(payOffEncounter(game))
        if (isDrifting(game)) break
      }
      if (starved) hungry++
      if (isDrifting(game)) continue
      if (dockedPort(game) !== to) throw new Error(`Lost course from ${from} to ${to}`)
      arrived++
      for (const id of GOOD_IDS) {
        const { quantity } = game.player.cargo[id]
        if (quantity) game = step(sellGoods(game, id, quantity))
      }
      if (game.player.gold > start.player.gold) profitable++
    }
    return { from, to, arrived, profitable, hungry }
  })
  console.table(stats)
  for (const row of stats) {
    expect(row.arrived, row.from).toBeGreaterThanOrEqual(0.9 * runs)
    expect(row.hungry, row.from).toBe(0)
  }
})
