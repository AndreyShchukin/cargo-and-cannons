import { describe, expect, it } from 'vitest'
import { PORT_DUES, SHIP_TYPES } from '../src/data/ships.ts'
import { portDues } from '../src/engine/dues.ts'
import { createGame, sailDay, setCourse, toPort, type GameState } from '../src/state/game.ts'

describe('port dues', () => {
  it('grow with the ship and fall for a friend of the crown', () => {
    const raw = (type: 'hoy' | 'galleon') =>
      PORT_DUES.base + SHIP_TYPES[type].price * PORT_DUES.priceShare
    const hoy = portDues('hoy', 'lisbon', {})
    const galleon = portDues('galleon', 'lisbon', {})
    expect(hoy).toBe(Math.round(raw('hoy')))
    expect(galleon).toBeGreaterThan(hoy * 8)
    expect(portDues('galleon', 'lisbon', { spain: 50 })).toBe(
      Math.round(raw('galleon') * PORT_DUES.friend),
    )
    expect(portDues('galleon', 'lisbon', { spain: -50 })).toBe(
      Math.round(raw('galleon') * PORT_DUES.enemy),
    )
    // Another crown's grudge changes nothing in Lisbon.
    expect(portDues('galleon', 'lisbon', { england: -50 })).toBe(galleon)
  })

  it('are paid on arrival and reported', () => {
    const game: GameState = { ...createGame(1, { startPort: 'lisbon' }), quietUntil: 1e9 }
    const set = setCourse(game, toPort('seville'))
    if (!set.ok) throw new Error(set.error)
    let state = set.state
    for (let day = 0; day < 60; day++) {
      const before = state.player.gold
      const out = sailDay(state)
      state = out.state
      if (out.arrived) {
        expect(out.dues).toBe(portDues('hoy', 'seville', state.reputation))
        expect(before - state.player.gold).toBeGreaterThanOrEqual(out.dues ?? 0)
        return
      }
    }
    throw new Error('never arrived')
  })
})
