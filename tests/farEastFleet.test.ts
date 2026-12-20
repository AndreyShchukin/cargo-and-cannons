import { describe, expect, it } from 'vitest'
import { PIRATE_IDS, SHIP_ARMS } from '../src/data/battle.ts'
import { BLACK_SHIP, MANILA_GALLEON, NPCS, navyStateOf, type NpcId } from '../src/data/fleet.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORTS } from '../src/data/ports.ts'
import { SHIPYARD_TYPES, SHIP_TYPES } from '../src/data/ships.ts'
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
import { isAtSea, worldSeaGrid } from '../src/engine/seaGrid.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import { GAME_STATE_VERSION, createGame } from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const FAR_EAST_NPCS = [
  'jin-he',
  'shun-feng',
  'suetsugu-maru',
  'kedah',
  'graca',
  'espiritu-santo',
  'san-geronimo',
  'wokou',
  'moro-raider',
  'manila-squadron',
] as const satisfies readonly NpcId[]

const GALLEONS = ['espiritu-santo', 'san-geronimo'] as const

const shipOf = (fleet: Fleet, id: NpcId): NpcShip => {
  const ship = fleet.find((each) => each.id === id)
  if (!ship) throw new Error(`No ${id}`)
  return ship
}

describe('ships of the Far Eastern yards', () => {
  it('the junk is a roomy, sturdy trader, sold in Macao, Manila and Bantam', () => {
    const { junk } = SHIP_TYPES
    expect(junk.oceanGoing).toBe(true)
    expect(junk.hold).toBeGreaterThan(SHIP_TYPES.ghurab.hold)
    expect(junk.price).toBeLessThan(SHIP_TYPES.ghurab.price)
    for (const port of ['macao', 'manila', 'bantam'] as const) expect(SHIPYARD_TYPES[port]).toContain('junk')
  })

  it('the red-seal ship is armed and sold only in Nagasaki', () => {
    const { shuinsen } = SHIP_TYPES
    expect(shuinsen.gunPorts).toBeGreaterThan(SHIP_TYPES.junk.gunPorts)
    expect(SHIPYARD_TYPES.nagasaki).toEqual(['shuinsen'])
  })
})

describe('ships of the Far East', () => {
  it('are armed, and the wokou and Moro raiders carry bounties', () => {
    for (const id of FAR_EAST_NPCS) expect(SHIP_ARMS[id].cannons).toBeGreaterThan(0)
    for (const id of ['wokou', 'moro-raider'] as const) {
      expect(PIRATE_IDS).toContain(id)
      expect(HUNT_BOUNTY[id].min).toBeGreaterThan(0)
    }
  })

  it('Chinese and Japanese merchants keep to the eastern seas', () => {
    for (const id of ['jin-he', 'shun-feng', 'suetsugu-maru'] as const) {
      const ports = traderPorts(id)
      expect(ports.length).toBeGreaterThan(3)
      for (const port of ports) expect(PORTS[port].region).toBe('farEast')
    }
    expect(traderPorts('kedah').some((port) => PORTS[port].region === 'indian')).toBe(true)
  })

  it('pirates and Manila’s squadron cruise in the China Sea and the Philippines', () => {
    for (const id of ['wokou', 'moro-raider', 'manila-squadron'] as const) {
      const { station } = NPCS[id]
      expect(isAtSea(worldSeaGrid(), station.centre)).toBe(true)
      expect(station.centre.lon).toBeGreaterThan(115)
      expect(station.centre.lon).toBeLessThan(126)
    }
    expect(NPCS['manila-squadron'].inspects).toBe(true)
    expect(navyStateOf('manila-squadron')).toBe('spain')
  })
})

describe('the Manila galleons', () => {
  it('leave Acapulco with silver in spring and Manila with silk in summer', () => {
    expect(legDue(MANILA_GALLEON, 0).to).toBe('acapulco')
    expect(legDue(MANILA_GALLEON, 80)).toMatchObject({ to: 'manila', cargo: 'silver' })
    expect(legDue(MANILA_GALLEON, 190)).toMatchObject({ to: 'acapulco', cargo: 'silk' })
  })

  it('cross the Pacific both ways within the year', () => {
    const rng = createRng(11)
    let fleet = createFleet(rng, 1)
    for (const id of GALLEONS) expect(shipOf(fleet, id).port).toBe('acapulco')
    for (let day = 2; day < 190; day++) fleet = advanceFleet(fleet, rng, day)
    for (const id of GALLEONS) {
      const ship = shipOf(fleet, id)
      expect(isInPort(ship)).toBe(true)
      expect(distanceBetween(ship.at, PORT_POSITIONS.manila)).toBeLessThan(5)
    }
    fleet = advanceFleet(fleet, rng, 190)
    expect(shipOf(fleet, 'espiritu-santo').freight).toBe('silk')
    for (let day = 191; day < 365 + 80; day++) fleet = advanceFleet(fleet, rng, day)
    for (const id of GALLEONS)
      expect(distanceBetween(shipOf(fleet, id).at, PORT_POSITIONS.acapulco)).toBeLessThan(5)
  }, 120_000)
})

describe('the Black Ship of Macao', () => {
  it('takes silk to Nagasaki in summer and brings silver back in autumn', () => {
    expect(legDue(BLACK_SHIP, 0).to).toBe('macao')
    expect(legDue(BLACK_SHIP, 160)).toMatchObject({ to: 'nagasaki', cargo: 'silk' })
    expect(legDue(BLACK_SHIP, 290)).toMatchObject({ to: 'macao', cargo: 'silver' })
  })
})

describe('saves from before the Far Eastern fleets', () => {
  it('get the new ships and keep the old ones', () => {
    const game = createGame(1)
    const fleet = game.fleet.filter((ship) => !(FAR_EAST_NPCS as readonly string[]).includes(ship.id))
    const items = new Map<string, string>([[SAVE_KEY, JSON.stringify({ ...game, version: 29, fleet })]])
    const loaded = loadGame({
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, value),
      removeItem: (key) => void items.delete(key),
    })
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    for (const id of FAR_EAST_NPCS) expect(loaded?.fleet.some((ship) => ship.id === id)).toBe(true)
    expect(loaded?.fleet).toHaveLength(game.fleet.length)
  })
})
