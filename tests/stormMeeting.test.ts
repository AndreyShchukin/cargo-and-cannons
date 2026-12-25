import { describe, expect, it } from 'vitest'
import { tallied } from '../src/engine/deeds.ts'
import { stormHelm, workStorm } from '../sim/stormBot.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { addToLot } from '../src/engine/trade.ts'
import { createGame, sailDay, setCourse, toPort, type GameState } from '../src/state/game.ts'
import { loadGame, saveGame, type SaveStorage } from '../src/state/save.ts'
import { finishStorm, goodAtStake, stakeOf, takeHelm, trustCrew } from '../src/state/storm.ts'

const laden = (seed: number): GameState => {
  const fresh = createGame(seed)
  const { player } = fresh
  const cargo = { ...player.cargo, wine: addToLot(player.cargo.wine, 20, 200) }
  const crew = { sailors: SHIP_TYPES[fresh.ship.type].crew.min + 3 }
  const course = setCourse({ ...fresh, crew, player: { ...player, cargo }, quietUntil: 1e9 }, toPort('gdansk'))
  if (!course.ok) throw new Error(course.error)
  return course.state
}

/** The day before a storm on a voyage north, and the storm waiting on the day after. */
const met = (() => {
  for (let seed = 1; seed < 200; seed++) {
    let before = laden(seed)
    for (let day = 0; day < 25 && before.voyage; day++) {
      const { state } = sailDay(before, { stormWaits: true })
      if (state.storm) return { before, stormy: state }
      before = state
    }
  }
  throw new Error('no storm in 200 voyages')
})()

const asleep = () => ({ steer: 0, hold: false })
const boxOf = (): SaveStorage => {
  const kept = new Map<string, string>()
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  }
}

describe('a storm on the way', () => {
  it('waits for the captain with nothing lost yet', () => {
    const { before, stormy } = met
    expect(sailDay(before, { stormWaits: true }).event).toBeUndefined()
    expect(stormy.storm?.stage).toBe('sighted')
    expect(stormy.ship.hull).toBe(before.ship.hull)
    expect(stormy.run).toBe(0.5)
  })

  it('left to the crew does exactly what it does when the road is skipped', () => {
    const { before, stormy } = met
    const byChance = sailDay(before)
    const trusted = trustCrew(stormy)
    expect(byChance.event).toEqual(trusted?.event)
    expect(byChance.state.storm).toBeUndefined()
    expect(trusted?.state.storm).toBeUndefined()
    expect(trusted?.state.ship).toEqual(byChance.state.ship)
    expect(trusted?.state.player).toEqual(byChance.state.player)
    expect(trusted?.state.crew).toEqual(byChance.state.crew)
    expect(trusted?.state.rngState).toBe(byChance.state.rngState)
  })

  it('costs nothing when every wave is met', () => {
    const helm = takeHelm(met.stormy)
    const run = workStorm(helm.storm?.seed ?? 0, (now) => stormHelm(now, { sees: 3 }))
    const { storm: _met, ...untouched } = helm
    expect(finishStorm(helm, run)?.state).toEqual({
      ...untouched,
      deeds: tallied(untouched.deeds, 'storms'),
    })
    expect(finishStorm(helm, run)?.event.helm?.struck).toBe(0)
  })

  it('takes hull, hands and goods for the waves that strike', () => {
    const helm = takeHelm(met.stormy)
    const goodId = goodAtStake(helm)
    const done = finishStorm(helm, workStorm(helm.storm?.seed ?? 0, asleep))
    if (!done || !goodId) throw new Error('nothing came of it')
    expect(done.state.ship.hull).toBeLessThan(helm.ship.hull)
    expect(done.state.ship.hull).toBeGreaterThanOrEqual(1)
    expect(done.state.crew.sailors).toBeLessThan(helm.crew.sailors)
    expect(done.state.player.cargo[goodId].quantity).toBeLessThan(
      helm.player.cargo[goodId].quantity,
    )
    expect(done.state.storm).toBeUndefined()
  })

  it('counts a navigator, a worn hull and a crammed hold', () => {
    const plain = stakeOf(met.stormy)
    const crew = { ...met.stormy.crew, navigator: { role: 'navigator', name: 'Ян' } as const }
    expect(stakeOf({ ...met.stormy, crew }).hullFactor).toBeLessThan(plain.hullFactor ?? 0)
    const ship = { ...met.stormy.ship, hull: 5 }
    expect(stakeOf({ ...met.stormy, ship }).hullFactor).toBeGreaterThan(plain.hullFactor ?? 0)
    const player = { ...met.stormy.player, holdCapacity: 20 }
    const roomy = { ...met.stormy.player, holdCapacity: 200 }
    expect(stakeOf({ ...met.stormy, player }).goodsFactor).toBeGreaterThan(
      stakeOf({ ...met.stormy, player: roomy }).goodsFactor ?? 0,
    )
  })

  it('is still there after the game is closed and opened again', () => {
    const box = boxOf()
    const helm = takeHelm(met.stormy)
    saveGame(box, helm)
    expect(loadGame(box)?.storm).toEqual(helm.storm)
  })

  it('settles itself by chance if a day passes without an answer', () => {
    const next = sailDay(met.stormy).state
    expect(next.storm).toBeUndefined()
  })
})
