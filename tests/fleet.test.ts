import { describe, expect, it } from 'vitest'
import { NPCS, type NpcId, type NpcSpec } from '../src/data/fleet.ts'
import { advanceFleet, createFleet, isInPort, type Fleet } from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { createGame, passDay } from '../src/state/game.ts'

const sailFor = (days: number, seed = 7): Fleet[] => {
  const rng = createRng(seed)
  const history: Fleet[] = [createFleet(rng)]
  for (let day = 0; day < days; day++) history.push(advanceFleet(history.at(-1) ?? [], rng))
  return history
}

const scheduled = (id: NpcId): boolean => {
  const spec: NpcSpec = NPCS[id]
  return spec.schedule !== undefined
}

describe('the fleet', () => {
  it('is the same for the same seed', () => {
    expect(sailFor(20, 3)).toEqual(sailFor(20, 3))
  })

  it('starts at sea, every ship about her business', () => {
    const [fleet = []] = sailFor(0)
    expect(fleet).toHaveLength(Object.keys(NPCS).length)
    // The silver fleet alone waits in Havana for its sailing day.
    for (const ship of fleet) expect(isInPort(ship)).toBe(scheduled(ship.id))
  })

  it('keeps pirates and warships on their stations', () => {
    for (const fleet of sailFor(120)) {
      for (const ship of fleet) {
        const spec = NPCS[ship.id]
        if (spec.kind === 'trader') continue
        expect(distanceBetween(ship.at, spec.station.centre)).toBeLessThan(
          spec.station.radius * 1.4,
        )
      }
    }
  })

  it('takes merchants from port to port and lets them rest there', () => {
    const history = sailFor(120)
    const visits = new Set<string>()
    for (const fleet of history) {
      for (const ship of fleet) {
        if (!isInPort(ship) || !ship.port) continue
        visits.add(`${ship.id}@${ship.port}`)
        expect(distanceBetween(ship.at, PORT_POSITIONS[ship.port])).toBeLessThan(1)
      }
    }
    expect(visits.size).toBeGreaterThan(10)
  })

  it('sails on with every passing day of the game and survives a save', () => {
    const game = createGame(11)
    const next = passDay(game).state
    expect(next.fleet).not.toEqual(game.fleet)
    expect(JSON.parse(JSON.stringify(next.fleet))).toEqual(next.fleet)
  })
})
