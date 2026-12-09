import { describe, expect, it } from 'vitest'
import { advanceFleet, type Fleet } from '../src/engine/fleet.ts'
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
    expect(navyOdds('armada', 'sale-rover')).toBeGreaterThan(0.55)
    expect(navyOdds('armada', 'sale-rover')).toBeLessThan(0.8)
    expect(navyOdds('armada', 'dunkirker')).toBeLessThan(navyOdds('armada', 'sale-rover'))
  })
})
