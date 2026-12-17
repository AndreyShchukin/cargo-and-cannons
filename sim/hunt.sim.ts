import { it } from 'vitest'
import { PIRATE_IDS, SHIP_ARMS, SUNK_LOOT_SHARE } from '../src/data/battle.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { fightRound, startBattle } from '../src/engine/battle.ts'
import { createRng } from '../src/engine/rng.ts'
import { repairCostPerPoint, type OwnedShip } from '../src/engine/shipyard.ts'
import { HUNT_BOUNTY } from '../src/engine/errands.ts'

/** Ducats a hunt nets per fight: bounty and spoils, less repairs, new hands and a beaten captain's losses. */
const PURSE_CARRIED = 3000
const SAILOR_HIRE = 5

it('hunts', () => {
  const rng = createRng(7)
  const cases: [ShipTypeId, number, number][] = [
    ['pinnace', 12, 50],
    ['xebec', 20, 120],
    ['frigate', 24, 130],
    ['galleon', 36, 220],
  ]
  for (const foe of PIRATE_IDS) {
    const { purse } = SHIP_ARMS[foe]
    const bounty = (HUNT_BOUNTY[foe].min + HUNT_BOUNTY[foe].max) / 2
    console.log(`\n--- ${foe}: bounty ~${bounty}`)
    for (const [type, cannons, sailors] of cases) {
      const N = 3000
      let net = 0
      let netOld = 0
      let wins = 0
      let repair = 0
      for (let i = 0; i < N; i++) {
        let battle = startBattle(foe, rng)
        let ship: OwnedShip = { type, hull: SHIP_TYPES[type].hull, cannons }
        let crew = { sailors }
        while (!battle.end) {
          const order = battle.range === 'alongside' ? 'open' : 'round'
          const o = fightRound({ battle, ship, crew, order, speed: SHIP_TYPES[type].speed }, rng)
          battle = o.battle
          ship = o.ship
          crew = o.crew
        }
        const mend = (SHIP_TYPES[type].hull - ship.hull) * repairCostPerPoint(type)
        const hands = (sailors - crew.sailors) * SAILOR_HIRE
        const meanPurse = (purse.min + purse.max) / 2
        const won = battle.end === 'captured' || battle.end === 'sunk'
        const spoils =
          battle.end === 'captured'
            ? meanPurse
            : battle.end === 'sunk'
              ? meanPurse * SUNK_LOOT_SHARE
              : 0
        const lost = battle.end === 'beaten' ? PURSE_CARRIED / 3 : 0
        const base = spoils - mend - hands - lost
        net += base + (won ? bounty : 0)
        netOld += base + (won ? 650 : 0)
        wins += won ? 1 : 0
        repair += mend
      }
      console.log(
        `${type}/${cannons}/${sailors}`.padEnd(18) +
          `win ${Math.round((wins / N) * 100)}%  repair ${Math.round(repair / N)}  net old ${Math.round(netOld / N)}  net new ${Math.round(net / N)}`,
      )
    }
  }
})
