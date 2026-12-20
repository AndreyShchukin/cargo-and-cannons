import { describe, expect, it } from 'vitest'
import { PIRATE_IDS, SHIP_ARMS } from '../src/data/battle.ts'
import { INDIA_FLEET, NPCS, navyStateOf, type NpcId } from '../src/data/fleet.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORTS } from '../src/data/ports.ts'
import { SHIPYARD_TYPES, SHIP_TYPES } from '../src/data/ships.ts'
import { pursuePlayer } from '../src/engine/battle.ts'
import { HUNT_BOUNTY } from '../src/engine/errands.ts'
import {
  advanceFleet,
  createFleet,
  isInPort,
  legDue,
  traderPorts,
  type Fleet,
  type NpcShip,
} from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { isAtSea, isOnGrid, seaGrid, worldSeaGrid } from '../src/engine/seaGrid.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { GAME_STATE_VERSION, createGame } from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const INDIAN_NPCS = [
  'rahimi',
  'fath',
  'salama',
  'santiago',
  'santo-antonio',
  'sao-simao',
  'kunjali',
  'malabar-hawk',
  'goa-armada',
] as const satisfies readonly NpcId[]

const CARREIRA = ['santo-antonio', 'sao-simao'] as const

const atSea = (point: { lat: number; lon: number }) =>
  isAtSea(isOnGrid(seaGrid(), point) ? seaGrid() : worldSeaGrid(), point)

const shipOf = (fleet: Fleet, id: NpcId): NpcShip => {
  const ship = fleet.find((each) => each.id === id)
  if (!ship) throw new Error(`No ${id}`)
  return ship
}

describe('ships of the Indian yards', () => {
  it('the dhow is cheap and quick, sold in Mocha and Hormuz', () => {
    const { dhow } = SHIP_TYPES
    expect(dhow.oceanGoing).toBe(true)
    expect(dhow.price).toBeLessThan(SHIP_TYPES.fluyt.price)
    expect(dhow.speed).toBeGreaterThan(SHIP_TYPES.fluyt.speed)
    expect(SHIPYARD_TYPES.mocha).toContain('dhow')
    expect(SHIPYARD_TYPES.hormuz).toContain('dhow')
  })

  it('the ghurab is an armed merchant with a stout teak hull, sold in Surat and Cochin', () => {
    const { ghurab } = SHIP_TYPES
    expect(ghurab.oceanGoing).toBe(true)
    expect(ghurab.hull).toBeGreaterThan(SHIP_TYPES.fluyt.hull)
    expect(ghurab.gunPorts).toBeGreaterThan(SHIP_TYPES.fluyt.gunPorts)
    expect(SHIPYARD_TYPES.surat).toContain('ghurab')
    expect(SHIPYARD_TYPES.cochin).toContain('ghurab')
  })
})

describe('ships of the Indian Ocean', () => {
  it('are armed, and the Malabar corsairs carry bounties', () => {
    for (const id of INDIAN_NPCS) expect(SHIP_ARMS[id].cannons).toBeGreaterThan(0)
    for (const id of ['kunjali', 'malabar-hawk'] as const) {
      expect(PIRATE_IDS).toContain(id)
      expect(HUNT_BOUNTY[id].min).toBeGreaterThan(0)
    }
  })

  it('Gujarati, Arab and Portuguese merchants keep to the Indian Ocean', () => {
    for (const id of ['rahimi', 'fath', 'salama', 'santiago'] as const) {
      const ports = traderPorts(id)
      expect(ports.length).toBeGreaterThan(1)
      for (const port of ports) expect(PORTS[port].region).toBe('indian')
    }
  })

  it('corsairs and the armada of Goa cruise off the Indian coast', () => {
    for (const id of ['kunjali', 'malabar-hawk', 'goa-armada'] as const) {
      const { station } = NPCS[id]
      expect(atSea(station.centre)).toBe(true)
      expect(station.centre.lon).toBeGreaterThan(65)
      expect(station.centre.lon).toBeLessThan(80)
    }
    expect(NPCS['goa-armada'].inspects).toBe(true)
    expect(navyStateOf('goa-armada')).toBe('spain')
  })

  it('the armada of Goa gives chase only to a captain with smuggled goods aboard', () => {
    const armada: NpcShip = { id: 'goa-armada', at: { lat: 14, lon: 73 }, restDays: 0 }
    const quarry = (hasContraband: boolean) => ({
      at: { lat: 14.1, lon: 73.1 },
      next: { lat: 14.2, lon: 73.2 },
      canBeSpotted: true,
      isWanted: false,
      hasContraband,
    })
    const always = () => 0
    expect(pursuePlayer([armada], quarry(false), always).fleet[0]?.chase).toBeUndefined()
    expect(pursuePlayer([armada], quarry(true), always).fleet[0]?.chase?.target).toBe('player')
  })
})

describe('the Carreira da Índia', () => {
  it('sails from Lisbon in spring and home with pepper after the new year', () => {
    expect(legDue(INDIA_FLEET, 0).to).toBe('lisbon')
    expect(legDue(INDIA_FLEET, 70).to).toBe('goa')
    expect(legDue(INDIA_FLEET, 330)).toMatchObject({ to: 'lisbon', cargo: 'spices' })
  })

  it('waits in Lisbon, reaches Goa before the homeward sailing, and leaves laden', () => {
    const rng = createRng(7)
    let fleet = createFleet(rng, 1)
    for (const id of CARREIRA) expect(shipOf(fleet, id).port).toBe('lisbon')
    for (let day = 2; day < 330; day++) fleet = advanceFleet(fleet, rng, day)
    for (const id of CARREIRA) {
      const ship = shipOf(fleet, id)
      expect(isInPort(ship)).toBe(true)
      expect(distanceBetween(ship.at, PORT_POSITIONS.goa)).toBeLessThan(5)
    }
    fleet = advanceFleet(fleet, rng, 330)
    const carrack = shipOf(fleet, 'santo-antonio')
    expect(carrack.port).toBe('lisbon')
    expect(carrack.freight).toBe('spices')
  }, 120_000)
})

describe('saves from before the Indian fleets', () => {
  it('get the new ships and keep the old ones', () => {
    const game = createGame(1)
    const fleet = game.fleet.filter((ship) => !(INDIAN_NPCS as readonly string[]).includes(ship.id))
    const items = new Map<string, string>([[SAVE_KEY, JSON.stringify({ ...game, version: 27, fleet })]])
    const loaded = loadGame({
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, value),
      removeItem: (key) => void items.delete(key),
    })
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    for (const id of INDIAN_NPCS) expect(loaded?.fleet.some((ship) => ship.id === id)).toBe(true)
    expect(loaded?.fleet).toHaveLength(game.fleet.length)
  })
})
