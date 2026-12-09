import { it } from 'vitest'
import { startBattle, fightRound, fleeChance, type Tactic } from '../src/engine/battle.ts'
import { createRng } from '../src/engine/rng.ts'
import { PIRATE_ARMS, type PirateId } from '../src/data/battle.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
const pol: Record<string, (r: number, rng: () => number) => Tactic> = {
  volley: () => 'volley',
  boarding: () => 'boarding',
  manoeuvre: () => 'manoeuvre',
  'man-volley': (r) => (r % 2 ? 'volley' : 'manoeuvre'),
  random: (_, rng) => (['volley', 'boarding', 'manoeuvre'] as const)[Math.floor(rng() * 3)]!,
}
it('battles', () => {
  const rng = createRng(42)
  const cases: [ShipTypeId, number, number][] = [
    ['hoy', 0, 6],
    ['hoy', 2, 6],
    ['hoy', 2, 12],
    ['caravel', 6, 12],
    ['caravel', 6, 25],
    ['flyboat', 4, 8],
    ['fluyt', 0, 12],
    ['fluyt', 6, 12],
    ['fluyt', 6, 25],
    ['pinnace', 12, 25],
    ['pinnace', 12, 50],
    ['xebec', 20, 60],
    ['xebec', 20, 120],
    ['frigate', 24, 130],
    ['galleon', 36, 220],
  ]
  for (const pirate of Object.keys(PIRATE_ARMS) as PirateId[]) {
    console.log(`\n--- vs ${pirate} ${JSON.stringify(PIRATE_ARMS[pirate])}`)
    console.log(
      'ship/guns/crew'.padEnd(22) +
        'flee%'.padStart(6) +
        Object.keys(pol)
          .map((k) => k.padStart(24))
          .join(''),
    )
    for (const [type, cannons, sailors] of cases) {
      const cols = Object.entries(pol).map(([, f]) => {
        const N = 4000
        const ends: Record<string, number> = {}
        let hullLost = 0
        for (let i = 0; i < N; i++) {
          let b = startBattle(pirate, rng)
          let ship = { type, hull: SHIP_TYPES[type].hull, cannons }
          let crew = { sailors }
          let r = 0
          while (!b.end) {
            const o = fightRound({ battle: b, ship, crew, tactic: f(r++, rng) }, rng)
            b = o.battle
            ship = o.ship
            crew = o.crew
          }
          ends[b.end!] = (ends[b.end!] ?? 0) + 1
          hullLost += SHIP_TYPES[type].hull - ship.hull
        }
        const p = (k: string) => Math.round(((ends[k] ?? 0) / N) * 100)
        return `W${p('captured') + p('sunk')}/L${p('beaten')}/D${p('withdrew')} h${Math.round((hullLost / N / SHIP_TYPES[type].hull) * 100)}%`.padStart(
          24,
        )
      })
      const fc = Math.round(fleeChance(pirate, SHIP_TYPES[type].speed, { sailors }) * 100)
      console.log(
        `${type}/${cannons}/${sailors}`.padEnd(22) + String(fc).padStart(6) + cols.join(''),
      )
    }
  }
})
