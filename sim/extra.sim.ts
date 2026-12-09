import { it } from 'vitest'
import { play, type Policy } from './bot.ts'
import { createGame, toPort, type GameState } from '../src/state/game.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { createCrew, shipSpeedWith } from '../src/engine/crew.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { TARGET_STOCK_FACTOR } from '../src/data/ports.ts'
const SHIPS = (
  process.env.SHIPS ?? 'hoy,caravel,flyboat,pinnace,fluyt,hulk,nava,carrack,galleon'
).split(',') as ShipTypeId[]
const base: Policy = {
  name: 'x',
  pirates: 'flee',
  tactic: 'manoeuvre-volley',
  upgrade: false,
  cannons: 0,
  officers: false,
  workshops: [],
  noPirates: true,
}
const withShip = (seed: number, type: ShipTypeId, gold: number, port = 'lisbon'): GameState => {
  const g = createGame(seed)
  const ship = createShip(type)
  const crew = createCrew(type)
  return {
    ...g,
    location: toPort(port as never),
    ship,
    crew,
    shipSpeed: shipSpeedWith(crew, type),
    player: { ...g.player, gold, holdCapacity: SHIP_TYPES[type].hold },
    quietUntil: 1e9,
  }
}
it('throughput per ship', () => {
  console.log(
    process.env.DEPTH,
    TARGET_STOCK_FACTOR,
    'ship: trade profit per day (no pirates, 200 days, gold start 20000, perfect prices), median of 8 seeds',
  )
  for (const t of SHIPS) {
    const r = Array.from({ length: 8 }, (_, i) => {
      const o = play(i + 1, base, 200, withShip(i + 1, t, 20000))
      return (o.stats.tradeProfit - o.stats.wagesAndUpkeep - o.stats.repairSpent) / o.stats.seaDays
    })
    r.sort((a, b) => a - b)
    const sp = SHIP_TYPES[t]
    console.log(
      `  ${t.padEnd(8)} hold ${sp.hold} speed ${sp.speed} price ${sp.price}: net ${Math.round(r[4]!)}/day  -> pays for itself in ${Math.round(sp.price / r[4]!)} days`,
    )
  }
})
it('lazy workshops', () => {
  for (const id of ['distillery', 'sugarMill'] as const) {
    const port = id === 'distillery' ? 'gdansk' : 'madeira'
    const r = Array.from({ length: 5 }, (_, i) => {
      const o = play(
        i + 1,
        { ...base, workshops: [id], lazy: id },
        120,
        withShip(i + 1, 'hoy', 4600, port),
      )
      return { o, perDay: (o.state.player.gold - 2600) / o.stats.waitDays }
    })
    console.log(
      `lazy ${id}: never leave port, press wait-a-day 120 times: net ${r.map((x) => Math.round(x.perDay)).join(', ')} ducats/day; real time ${Math.round((120 * 1.6) / 60)} min`,
    )
  }
})
