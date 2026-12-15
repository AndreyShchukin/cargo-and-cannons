import { describe, expect, it } from 'vitest'
import { NAVY_SIGHT, PIRATE_IDS, SHIP_ARMS } from '../src/data/battle.ts'
import { NPC_IDS, NPCS, type NpcId, type NpcSpec } from '../src/data/fleet.ts'
import { PORTS, isPortOpen, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import { HUNT_BOUNTY } from '../src/engine/errands.ts'
import { advanceFleet, createFleet, isGone, traderPorts } from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { isAtSea, isOnGrid, seaGrid, worldSeaGrid } from '../src/engine/seaGrid.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { GAME_STATE_VERSION, createGame } from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const ATLANTIC_NPCS = [
  'sao-jorge',
  'boa-viagem',
  'madre-de-deus',
  'malice-scourge',
  'roebuck',
  'portuguese-squadron',
] as const satisfies readonly NpcId[]

const regionOf = (port: PortId) => PORTS[port].region

const atSea = (point: { lat: number; lon: number }) =>
  isAtSea(isOnGrid(seaGrid(), point) ? seaGrid() : worldSeaGrid(), point)

/** Every port each merchant lies in over a year, seeded. */
const portsVisited = (days: number): Map<NpcId, Set<PortId>> => {
  const rng = createRng(7)
  let fleet = createFleet(rng)
  const seen = new Map<NpcId, Set<PortId>>()
  for (let day = 0; day < days; day++) {
    fleet = advanceFleet(fleet, rng)
    for (const ship of fleet) {
      if (ship.port === undefined || ship.course !== undefined || isGone(ship)) continue
      const ports = seen.get(ship.id) ?? new Set<PortId>()
      ports.add(ship.port)
      seen.set(ship.id, ports)
    }
  }
  return seen
}

describe('ships of the Atlantic', () => {
  it('are all at sea in a fresh world and armed', () => {
    for (const id of ATLANTIC_NPCS) {
      expect(NPC_IDS).toContain(id)
      expect(SHIP_ARMS[id].crew).toBeGreaterThan(0)
    }
    const fleet = createFleet(createRng(3))
    for (const id of ATLANTIC_NPCS) expect(fleet.some((ship) => ship.id === id)).toBe(true)
  })

  it('privateers and the squadron keep to the waters off the Azores', () => {
    const azores = { lat: 38.65, lon: -27.22 }
    for (const id of ['malice-scourge', 'roebuck', 'portuguese-squadron'] as const) {
      const spec = NPCS[id]
      expect(atSea(spec.station.centre)).toBe(true)
      expect(distanceBetween(spec.station.centre, azores)).toBeLessThan(250)
    }
    for (let seed = 1; seed <= 20; seed++) {
      const fleet = createFleet(createRng(seed))
      const cruisers = fleet.filter((each) => {
        const spec: NpcSpec = NPCS[each.id]
        return spec.kind !== 'trader' && spec.schedule === undefined
      })
      for (const ship of cruisers)
        expect(atSea(ship.at)).toBe(true)
    }
  }, 60_000)

  it('the Portuguese squadron can sight both privateers on their stations', () => {
    const squadron = NPCS['portuguese-squadron']
    for (const id of ['malice-scourge', 'roebuck'] as const) {
      const miles = distanceBetween(squadron.station.centre, NPCS[id].station.centre)
      expect(miles).toBeLessThan(NAVY_SIGHT + squadron.station.radius)
    }
  })

  it('the English privateers are pirates with a bounty on them', () => {
    for (const id of ['malice-scourge', 'roebuck'] as const) {
      expect(PIRATE_IDS).toContain(id)
      expect(NPCS[id].crew).toBe('англійські капери')
      expect(HUNT_BOUNTY[id].min).toBeGreaterThan(0)
    }
  })

  it('merchants trade only with open ports of their waters', () => {
    expect(traderPorts('boa-viagem').every((port) => regionOf(port) === 'atlantic')).toBe(true)
    expect(traderPorts('sao-jorge')).toEqual(expect.arrayContaining(['elmina', 'lisbon']))
    expect(traderPorts('stella')).toEqual(expect.arrayContaining(['angra', 'elmina', 'lisbon']))
    expect(traderPorts('anna').every((port) => regionOf(port) === 'europe')).toBe(true)
    for (const id of NPC_IDS) {
      const spec: NpcSpec = NPCS[id]
      const ports = traderPorts(id)
      expect(ports.every(isPortOpen)).toBe(true)
      if (spec.kind === 'trader' && !SHIP_TYPES[spec.type].oceanGoing)
        expect(ports.every((port) => regionOf(port) === 'europe')).toBe(true)
    }
  })

  it('over a year Atlantic merchants call at the islands and the Gold Coast', () => {
    const seen = portsVisited(365)
    const atlanticCalls = [...seen.values()].flatMap((ports) =>
      [...ports].filter((port) => regionOf(port) === 'atlantic'),
    )
    expect(new Set(atlanticCalls)).toEqual(new Set(['angra', 'ribeiraGrande', 'elmina']))
    for (const port of seen.get('boa-viagem') ?? []) expect(regionOf(port)).toBe('atlantic')
    for (const port of seen.get('nordstjernen') ?? []) expect(regionOf(port)).toBe('europe')
  }, 30_000)

  it('an old save gets the new ships and keeps its own', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const game = createGame(1)
    const fleet = game.fleet
      .filter((ship) => !(ATLANTIC_NPCS as readonly NpcId[]).includes(ship.id))
      .map((ship) => (ship.id === 'anna' ? { ...ship, restDays: 9 } : ship))
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, version: 22, fleet }))
    const loaded = loadGame(storage)
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    expect(loaded?.fleet.find((ship) => ship.id === 'anna')?.restDays).toBe(9)
    for (const id of ATLANTIC_NPCS) expect(loaded?.fleet.some((ship) => ship.id === id)).toBe(true)
  })
})
