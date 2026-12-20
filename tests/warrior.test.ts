import { describe, expect, it } from 'vitest'
import { BRANCHES } from '../src/data/skills.ts'
import {
  battleSpoils,
  fightRound,
  fleeChance,
  NO_PROWESS,
  pursuePlayer,
  repairLimit,
  startBattle,
  type Battle,
  type Prowess,
} from '../src/engine/battle.ts'
import { createCareer, dreadOf, prowessOf, type Career } from '../src/engine/career.ts'
import { createRng } from '../src/engine/rng.ts'
import type { Fleet } from '../src/engine/fleet.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { NPCS } from '../src/data/fleet.ts'

const warrior = (...skills: Career['skills']): Career => ({ xp: 1e6, skills })

const round = (battle: Battle, prowess: Prowess, seed: number) =>
  fightRound(
    {
      battle: { ...battle, intent: 'round' },
      ship: { ...createShip('caravel'), cannons: 10 },
      crew: { sailors: 30 },
      order: 'round',
      speed: 120,
      aim: 0.5,
      prowess,
    },
    createRng(seed),
  ).battle

describe('the warrior branch', () => {
  it('is open', () => {
    expect(BRANCHES.warrior.isOpen).toBe(true)
  })

  it('changes nothing in battle without the skills', () => {
    expect(prowessOf(createCareer())).toEqual(NO_PROWESS)
    expect(dreadOf(createCareer())).toBe(1)
  })

  it('gunner: volleys hit harder', () => {
    const battle = startBattle('dunkirker', createRng(1))
    const plain = round(battle, NO_PROWESS, 3).log[0]?.hullDealt ?? 0
    const gunner = round(battle, prowessOf(warrior('gunner')), 3).log[0]?.hullDealt ?? 0
    expect(gunner).toBeGreaterThan(plain)
  })

  it('slippery: getting away is likelier', () => {
    const plain = fleeChance('dunkirker', 80, { sailors: 6 })
    expect(
      fleeChance(
        'dunkirker',
        80,
        { sailors: 6 },
        prowessOf(warrior(...Array<'slippery'>(5).fill('slippery'))),
      ),
    ).toBeCloseTo(plain + 0.1)
  })

  it('carpenter: one more patching round', () => {
    expect(repairLimit(prowessOf(warrior('carpenter', 'carpenter')))).toBe(repairLimit())
    expect(repairLimit(prowessOf(warrior('carpenter', 'carpenter', 'carpenter')))).toBe(
      repairLimit() + 1,
    )
  })

  it('privateer: richer spoils', () => {
    const battle: Battle = { ...startBattle('dunkirker', createRng(1)), end: 'captured' }
    const plain = battleSpoils(battle, createRng(5)).gold
    const rich = battleSpoils(
      battle,
      createRng(5),
      prowessOf(warrior(...Array<'privateer'>(5).fill('privateer'))).plunder,
    ).gold
    expect(rich).toBe(Math.round(plain * 1.3))
  })

  it('dreaded: pirates catch sight of the captain less often', () => {
    const pirate = NPCS.dunkirker
    const spotted = (dread: number) =>
      Array.from({ length: 400 }, (_, seed) => {
        const at = { lat: 50, lon: 0 }
        const fleet: Fleet = [{ id: 'dunkirker', at, restDays: 0 }]
        const quarry = { at, next: { lat: 50, lon: 1 }, canBeSpotted: true, isWanted: false, dread }
        return pursuePlayer(fleet, quarry, createRng(seed)).fleet[0]?.chase !== undefined
      }).filter(Boolean).length
    expect(pirate.kind).toBe('pirate')
    expect(spotted(0.5)).toBeLessThan(spotted(1) * 0.7)
  })
})
