import { it } from 'vitest'
import { PIRATE_IDS } from '../src/data/battle.ts'
import type { NpcId } from '../src/data/fleet.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { fightRound, ordersAt, startBattle, type Battle, type Order } from '../src/engine/battle.ts'
import type { OwnedShip } from '../src/engine/shipyard.ts'
import { createRng } from '../src/engine/rng.ts'

type Policy = (b: Battle, crew: number, rng: () => number) => Order

/** Order policies a player might follow, each picking only what the range allows. */
const ALL: Record<string, Policy> = {
  gunner: (b) => (b.range === 'alongside' ? 'open' : 'round'),
  runner: (b) => (b.range === 'far' ? 'flee' : 'open'),
  kite: (b) =>
    b.range === 'far'
      ? b.enemy.rigging > 0.6
        ? 'chain'
        : 'round'
      : b.range === 'near'
        ? 'open'
        : 'open',
  hunter: (b) => (b.range === 'alongside' ? 'board' : b.enemy.rigging > 0.5 ? 'chain' : 'close'),
  brawler: (b) => (b.range === 'far' ? 'close' : b.range === 'near' ? 'grape' : 'board'),
  smart: (b, crew) => {
    const strong = crew > b.enemy.sailors * 1.2
    if (strong) return b.range === 'far' ? 'close' : b.range === 'near' ? 'grape' : 'board'
    if (b.range === 'alongside') return 'open'
    return b.enemy.rigging > 0.6 ? 'chain' : 'round'
  },
  random: (b, _, rng) => {
    const orders = ordersAt(b.range)
    return orders[Math.floor(rng() * orders.length)] ?? 'round'
  },
}

const POLICIES: Record<string, Policy> = process.env.POL
  ? Object.fromEntries(process.env.POL.split(',').map((k) => [k, ALL[k] as Policy]))
  : ALL

const FOES: NpcId[] = (process.env.FOES?.split(',') as NpcId[] | undefined) ?? [
  ...PIRATE_IDS,
  'fortuna',
  'royal-navy',
]

it('battles', () => {
  const rng = createRng(42)
  const cases: [ShipTypeId, number, number][] = [
    ['hoy', 0, 6],
    ['hoy', 2, 12],
    ['caravel', 6, 12],
    ['caravel', 6, 25],
    ['fluyt', 6, 25],
    ['pinnace', 12, 50],
    ['xebec', 20, 120],
    ['frigate', 24, 130],
    ['galleon', 36, 220],
  ]
  for (const foe of FOES) {
    console.log(`\n--- vs ${foe}`)
    console.log(
      'ship/guns/crew'.padEnd(20) +
        Object.keys(POLICIES)
          .map((k) => k.padStart(26))
          .join(''),
    )
    for (const [type, cannons, sailors] of cases) {
      const cols = Object.values(POLICIES).map((policy) => {
        const N = 3000
        const ends: Record<string, number> = {}
        let hullLost = 0
        let rounds = 0
        for (let i = 0; i < N; i++) {
          let battle = startBattle(foe, rng)
          let ship: OwnedShip = { type, hull: SHIP_TYPES[type].hull, cannons }
          let crew = { sailors }
          while (!battle.end) {
            const order = policy(battle, crew.sailors, rng)
            const o = fightRound({ battle, ship, crew, order, speed: SHIP_TYPES[type].speed }, rng)
            battle = o.battle
            ship = o.ship
            crew = o.crew
          }
          ends[battle.end ?? 'none'] = (ends[battle.end ?? 'none'] ?? 0) + 1
          hullLost += SHIP_TYPES[type].hull - ship.hull
          rounds += battle.log.length
        }
        const p = (k: string) => Math.round(((ends[k] ?? 0) / N) * 100)
        return `W${p('captured') + p('sunk')}/L${p('beaten')}/D${p('withdrew')}/E${p('escaped')} h${Math.round((hullLost / N / SHIP_TYPES[type].hull) * 100)} r${(rounds / N).toFixed(1)}`.padStart(
          26,
        )
      })
      console.log(`${type}/${cannons}/${sailors}`.padEnd(20) + cols.join(''))
    }
  }
})
