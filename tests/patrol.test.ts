import { describe, expect, it } from 'vitest'
import type { NpcId } from '../src/data/fleet.ts'
import { xpForLevel } from '../src/engine/career.ts'
import { advanceFleet, type Fleet, type NpcShip } from '../src/engine/fleet.ts'
import { captainLevel, freshCaptain } from '../src/engine/npcCaptains.ts'
import { navyOdds, patrol, type SeaBattle } from '../src/engine/patrol.ts'
import { createRng } from '../src/engine/rng.ts'

/** The Spanish galleon and the Salé rover alone off Portugal, 60 miles apart. */
const meeting = (pirateRest = 0): Fleet => [
  { id: 'armada', at: { lat: 37.5, lon: -11 }, restDays: 0 },
  { id: 'sale-rover', at: { lat: 36.5, lon: -11 }, restDays: pirateRest },
]

/** Days pass until the first battle; undefined if none within a fortnight. */
const firstBattle = (seed: number): { battle: SeaBattle; fleet: Fleet } | undefined => {
  const rng = createRng(seed)
  let fleet = meeting()
  for (let day = 0; day < 14; day++) {
    fleet = advanceFleet(fleet, rng)
    const outcome = patrol(fleet, rng)
    fleet = outcome.fleet
    const battle = outcome.battles[0]
    if (battle) return { battle, fleet }
  }
  return undefined
}

describe('warships hunting pirates', () => {
  it('give chase to a pirate in sight', () => {
    const rng = createRng(1)
    const tries = Array.from({ length: 10 }, () => patrol(meeting(), rng).fleet[0])
    const hunter = tries.find((ship) => ship?.chase)
    expect(hunter?.chase).toEqual({ target: 'sale-rover', days: 0 })
    expect(hunter?.course).toBeDefined()
  })

  it('leave a pirate alone while she rests after a beating', () => {
    const rng = createRng(1)
    const tries = Array.from({ length: 10 }, () => patrol(meeting(9), rng).fleet[0])
    expect(tries.every((ship) => ship?.chase === undefined)).toBe(true)
  })

  it('bring her to battle, and the loser goes off to mend', () => {
    const found = Array.from({ length: 20 }, (_, seed) => firstBattle(seed + 1)).find(Boolean)
    if (!found) throw new Error('no battle')
    const { battle, fleet } = found
    expect([battle.winner, battle.loser].sort()).toEqual(['armada', 'sale-rover'])
    const loser = fleet.find((ship) => ship.id === battle.loser)
    const winner = fleet.find((ship) => ship.id === battle.winner)
    expect(loser?.restDays).toBeGreaterThan(10)
    expect(loser?.chase).toBeUndefined()
    expect(winner?.chase).toBeUndefined()
  })

  it('can be won by either side, the warship more often', () => {
    const winners = Array.from({ length: 40 }, (_, seed) => firstBattle(seed + 1)?.battle.winner)
    const navy = winners.filter((id) => id === 'armada').length
    const pirate = winners.filter((id) => id === 'sale-rover').length
    expect(pirate).toBeGreaterThan(0)
    expect(navy).toBeGreaterThan(pirate)
  })

  it('weigh the odds by guns and men', () => {
    const plain = (id: NpcId, level: number): NpcShip => ({
      id,
      at: { lat: 0, lon: 0 },
      restDays: 0,
      captain: { xp: xpForLevel(level), skills: [], generation: 1 },
    })
    expect(navyOdds(plain('armada', 10), plain('sale-rover', 10))).toBeGreaterThan(0.55)
    expect(navyOdds(plain('armada', 10), plain('sale-rover', 10))).toBeLessThan(0.8)
    expect(navyOdds(plain('armada', 10), plain('dunkirker', 10))).toBeLessThan(
      navyOdds(plain('armada', 10), plain('sale-rover', 10)),
    )
  })

  it('weigh the captains too: a seasoned corsair stands better against the same warship', () => {
    const at = { lat: 0, lon: 0 }
    const navy: NpcShip = { id: 'armada', at, restDays: 0 }
    const green: NpcShip = {
      id: 'sale-rover',
      at,
      restDays: 0,
      captain: freshCaptain('sale-rover', 3),
    }
    const famous: NpcShip = { id: 'sale-rover', at, restDays: 0 }
    expect(captainLevel(famous)).toBe(32)
    expect(captainLevel(green)).toBeLessThan(32)
    expect(navyOdds(navy, famous)).toBeLessThan(navyOdds(navy, green))
  })
})
