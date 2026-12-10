import { describe, expect, it } from 'vitest'
import { PORT_IDS } from '../src/data/ports.ts'
import { createGame, sailDay, setCourse, toPort, type GameState } from '../src/state/game.ts'
import { arrivalFraction } from '../src/ui/useGame.ts'

const underWay = (): GameState => {
  const game = { ...createGame(7), quietUntil: 1e9 }
  const here = game.location.kind === 'port' ? game.location.portId : undefined
  const to = PORT_IDS.find((id) => id !== here) ?? 'lisbon'
  const set = setCourse(game, toPort(to))
  if (!set.ok) throw new Error(set.error)
  return set.state
}

describe('arrivalFraction', () => {
  it('is a whole day in port and on all but the last day at sea', () => {
    const game = { ...createGame(7), quietUntil: 1e9 }
    expect(arrivalFraction(game)).toBe(1)
    expect(arrivalFraction(underWay())).toBe(1)
  })

  it('ends the last day when the ship reaches the port, and she docks that day', () => {
    let state = underWay()
    while (arrivalFraction(state) === 1) state = sailDay(state).state
    const fraction = arrivalFraction(state)
    expect(fraction).toBeGreaterThan(0)
    expect(fraction).toBeLessThan(1)
    const day = sailDay(state)
    expect(day.arrived?.kind).toBe('port')
  })
})
