import { it } from 'vitest'
import { play, type Policy } from './bot.ts'
import { createGame, toPort, type GameState } from '../src/state/game.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { createCrew, shipSpeedWith } from '../src/engine/crew.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { PORT_IDS, type PortId } from '../src/data/ports.ts'

const SHIPS = (process.env.SHIPS ?? 'hoy,fluyt,carrack').split(',') as ShipTypeId[]
const SEEDS = Number(process.env.SEEDS ?? 4)
const DAYS = Number(process.env.DAYS ?? 200)
/** PORTS=genoa,venice,... keeps the bot to those ports, e.g. to see how a sea of its own pays. */
const ONLY = process.env.PORTS?.split(',') as PortId[] | undefined
const base: Policy = {
  name: 'x',
  ...(ONLY && { ports: ONLY }),
  pirates: 'flee',
  tactic: 'gunner',
  upgrade: false,
  cannons: 0,
  officers: false,
  workshops: [],
  noPirates: true,
}
const withShip = (seed: number, type: ShipTypeId): GameState => {
  const g = createGame(seed)
  const crew = createCrew(type)
  return {
    ...g,
    location: toPort(ONLY?.[0] ?? 'lisbon'),
    ship: createShip(type),
    crew,
    shipSpeed: shipSpeedWith(crew, type),
    player: { ...g.player, gold: 20000, holdCapacity: SHIP_TYPES[type].hold },
    quietUntil: 1e9,
  }
}

/** How often a trading bot ends a voyage in each port, and what it earns a day. */
it('port visits per ship', () => {
  for (const t of SHIPS) {
    const visits = Object.fromEntries(PORT_IDS.map((p) => [p, 0])) as Record<string, number>
    const perDay: number[] = []
    for (let i = 1; i <= SEEDS; i++) {
      const o = play(i, base, DAYS, withShip(i, t))
      for (const [route, n] of Object.entries(o.stats.routeCount)) {
        const to = route.split('>')[1]
        if (to && to in visits) visits[to] = (visits[to] ?? 0) + n
      }
      perDay.push(
        (o.stats.tradeProfit - o.stats.wagesAndUpkeep - o.stats.repairSpent) / o.stats.seaDays,
      )
    }
    perDay.sort((a, b) => a - b)
    const ranked = Object.entries(visits).sort((a, b) => b[1] - a[1])
    console.log(
      `${t.padEnd(8)} median net ${Math.round(perDay[Math.floor(SEEDS / 2)]!)}/day; arrivals: ${ranked.map(([p, n]) => `${p} ${n}`).join(', ')}`,
    )
  }
})
