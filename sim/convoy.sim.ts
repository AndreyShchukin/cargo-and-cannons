import { test } from 'vitest'
import { createGame, passDay, type GameState } from '../src/state/game.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { captainAt } from '../src/engine/fleetCaptains.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import type { Convoy, RouteStop } from '../src/engine/convoys.ts'
import { DEFAULT_SELL_MARGIN } from '../src/data/convoys.ts'

const DAYS = Number(process.env.DAYS ?? 365)

const convoyGame = (
  type: ShipTypeId,
  level: number,
  stops: RouteStop[],
  seed: number,
): GameState => {
  const g = createGame(seed, { startPort: stops[0]!.port })
  const convoy: Convoy = {
    id: 'c1',
    name: 'Test',
    ship: { type, hull: SHIP_TYPES[type].hull, cannons: Number(process.env.GUNS ?? 0) },
    captain: captainAt('X', level, 'merchant'),
    sailors: SHIP_TYPES[type].crew.min,
    cargo: {},
    at: PORT_POSITIONS[stops[0]!.port],
    port: stops[0]!.port,
    restDays: 0,
    route: { stops, sellMargin: DEFAULT_SELL_MARGIN },
    next: 0,
    unpaid: 0,
    log: [],
    earned: 0,
    since: 1,
  }
  return { ...g, convoys: [convoy], player: { ...g.player, gold: 1_000_000 }, quietUntil: 1e9 }
}

const routes: Record<string, RouteStop[]> = {
  'gdansk grain->amsterdam, cloth back': [
    { port: 'gdansk', buys: [{ good: 'grain', maxPrice: 8 }] },
    { port: 'amsterdam', buys: [{ good: 'cloth', maxPrice: 26 }] },
  ],
  'lisbon wine->antwerp, cloth back': [
    { port: 'lisbon', buys: [{ good: 'wine', maxPrice: 20 }] },
    { port: 'antwerp', buys: [{ good: 'cloth', maxPrice: 26 }] },
  ],
  'alexandria spices->marseille, wine->alexandria? (none)': [
    { port: 'alexandria', buys: [{ good: 'spices', maxPrice: 50 }] },
    { port: 'marseille' },
  ],
  'lubeck furs->london, cloth back': [
    { port: 'lubeck', buys: [{ good: 'furs', maxPrice: 60 }] },
    { port: 'london', buys: [{ good: 'cloth', maxPrice: 26 }] },
  ],
}

test('convoy income', () => {
  for (const [name, stops] of Object.entries(routes)) {
    for (const type of (process.env.TYPES ?? 'hoy,fluyt').split(',') as ShipTypeId[]) {
      for (const level of [Number(process.env.LEVEL ?? 8)]) {
        const per: number[] = []
        const raids: Record<string, number> = {}
        for (const seed of [1, 2, 3]) {
          let g = convoyGame(type, level, stops, seed)
          const base = createGame(seed, { startPort: stops[0]!.port })
          let b: GameState = {
            ...base,
            player: { ...base.player, gold: 1_000_000 },
            quietUntil: 1e9,
          }
          for (let d = 0; d < DAYS; d++) {
            const out = passDay(g)
            g = out.state
            for (const r of out.convoyRaids ?? []) raids[r.outcome] = (raids[r.outcome] ?? 0) + 1
            b = passDay(b).state
          }
          per.push((g.player.gold - b.player.gold) / DAYS)
        }
        const avg = per.reduce((a, x) => a + x, 0) / per.length
        console.log(
          `${name} | ${type} L${level} guns${process.env.GUNS ?? 0}: ${avg.toFixed(0)}/day raids(3 seeds) ${JSON.stringify(raids)}`,
        )
      }
    }
  }
})
