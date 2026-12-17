import { describe, expect, it } from 'vitest'
import { PIRATE_IDS, SHIP_ARMS } from '../src/data/battle.ts'
import { NPCS, TREASURE_FLEET, YEAR_DAYS, type NpcId } from '../src/data/fleet.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { PORTS } from '../src/data/ports.ts'
import { SHIPYARD_TYPES, SHIP_TYPES } from '../src/data/ships.ts'
import { battleSpoils, pursuePlayer, startBattle } from '../src/engine/battle.ts'
import { HUNT_BOUNTY } from '../src/engine/errands.ts'
import {
  advanceFleet,
  createFleet,
  daysToSailing,
  isInPort,
  legDue,
  traderPorts,
  type Fleet,
  type NpcShip,
} from '../src/engine/fleet.ts'
import { createRng } from '../src/engine/rng.ts'
import { isAtSea, isOnGrid, seaGrid, worldSeaGrid } from '../src/engine/seaGrid.ts'
import { distanceBetween } from '../src/engine/travel.ts'
import {
  GAME_STATE_VERSION,
  buyGoods,
  buyGoodsToStore,
  buyWarehouseHere,
  storeGoodsHere,
  takeGoodsHere,
  contrabandAboard,
  createGame,
  fightEncounter,
  isWanted,
  payOffEncounter,
  sellGoods,
  type GameState,
} from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const CARIBBEAN_NPCS = [
  'rosario',
  'santa-clara',
  'san-pedro',
  'conceicao',
  'san-felipe',
  'santo-tomas',
  'buen-jesus',
  'la-sirene',
  'dragon',
  'indies-guard',
  'flota-capitana',
] as const satisfies readonly NpcId[]

const SILVER_FLEET = ['san-felipe', 'santo-tomas', 'buen-jesus', 'flota-capitana'] as const

const atSea = (point: { lat: number; lon: number }) =>
  isAtSea(isOnGrid(seaGrid(), point) ? seaGrid() : worldSeaGrid(), point)

const inPort = (patch: Partial<GameState> = {}): GameState => ({
  ...createGame(1),
  location: { kind: 'port', portId: 'havana' },
  quietUntil: 1e9,
  ...patch,
})

const shipOf = (fleet: Fleet, id: NpcId): NpcShip => {
  const ship = fleet.find((each) => each.id === id)
  if (!ship) throw new Error(`No ${id}`)
  return ship
}

describe('the galizabra', () => {
  it('is a fast ocean-going Spanish courier sold in Seville and Havana', () => {
    const galizabra = SHIP_TYPES.galizabra
    expect(galizabra.oceanGoing).toBe(true)
    expect(galizabra.speed).toBeGreaterThan(SHIP_TYPES.fluyt.speed)
    expect(galizabra.hold).toBeLessThan(SHIP_TYPES.fluyt.hold)
    expect(SHIPYARD_TYPES.seville).toContain('galizabra')
    expect(SHIPYARD_TYPES.havana).toContain('galizabra')
  })
})

describe('ships of the Caribbean', () => {
  it('are armed, and the new pirates carry bounties', () => {
    for (const id of CARIBBEAN_NPCS) expect(SHIP_ARMS[id].cannons).toBeGreaterThan(0)
    for (const id of ['la-sirene', 'dragon'] as const) {
      expect(PIRATE_IDS).toContain(id)
      expect(HUNT_BOUNTY[id].min).toBeGreaterThan(0)
    }
  })

  it('Spanish merchants of the Main keep to the New World', () => {
    for (const id of ['rosario', 'santa-clara'] as const) {
      const ports = traderPorts(id)
      expect(ports.length).toBeGreaterThan(1)
      for (const port of ports) expect(PORTS[port].region).toBe('newWorld')
    }
    expect(traderPorts('san-pedro').some((port) => PORTS[port].region === 'europe')).toBe(true)
  })

  it('corsairs and the Indies guard cruise Caribbean waters', () => {
    for (const id of ['la-sirene', 'dragon', 'indies-guard'] as const) {
      const { station } = NPCS[id]
      expect(atSea(station.centre)).toBe(true)
      expect(station.centre.lon).toBeLessThan(-60)
      expect(station.centre.lat).toBeLessThan(25)
    }
    expect(NPCS['indies-guard'].inspects).toBe(true)
  })
})

describe('the silver fleet', () => {
  it('keeps a yearly timetable: out to Seville with silver, home to Havana', () => {
    expect(legDue(TREASURE_FLEET, 0).to).toBe('havana')
    expect(legDue(TREASURE_FLEET, 60)).toMatchObject({ to: 'seville', cargo: 'silver' })
    expect(legDue(TREASURE_FLEET, 200).to).toBe('havana')
    expect(legDue(TREASURE_FLEET, YEAR_DAYS + 61).to).toBe('seville')
    expect(daysToSailing(TREASURE_FLEET, 50)).toMatchObject({ days: 10, leg: { to: 'seville' } })
  })

  it('waits in Havana, sails for Seville laden with silver, and comes back', () => {
    const rng = createRng(5)
    let fleet = createFleet(rng, 1)
    for (const id of SILVER_FLEET) expect(shipOf(fleet, id).port).toBe('havana')
    for (let day = 2; day < 60; day++) fleet = advanceFleet(fleet, rng, day)
    for (const id of SILVER_FLEET) expect(isInPort(shipOf(fleet, id))).toBe(true)
    fleet = advanceFleet(fleet, rng, 60)
    for (const id of SILVER_FLEET) {
      const ship = shipOf(fleet, id)
      expect(ship.port).toBe('seville')
      expect(isInPort(ship)).toBe(false)
    }
    const galleon = shipOf(fleet, 'san-felipe')
    expect(galleon.freight).toBe('silver')
    expect(galleon.load).toBe(1)
    for (let day = 61; day < 170; day++) fleet = advanceFleet(fleet, rng, day)
    for (const id of SILVER_FLEET) {
      const ship = shipOf(fleet, id)
      // A capitana that has run after a pirate may still be on her way.
      if (id === 'flota-capitana' && !isInPort(ship)) continue
      expect(isInPort(ship)).toBe(true)
      expect(distanceBetween(ship.at, PORT_POSITIONS.seville)).toBeLessThan(5)
      expect(ship.freight).toBeUndefined()
    }
    fleet = advanceFleet(fleet, rng, 170)
    expect(shipOf(fleet, 'san-felipe').port).toBe('havana')
    expect(shipOf(fleet, 'san-felipe').freight).toBeUndefined()
  }, 60_000)

  it('a galleon taken on the way gives up her silver', () => {
    const rng = createRng(3)
    const battle = { ...startBattle('san-felipe', rng), end: 'captured' as const }
    const spoils = battleSpoils(battle, rng, 1, 1, 'silver')
    expect(spoils.goods).toEqual([{ goodId: 'silver', quantity: SHIP_TYPES.galleon.hold }])
  })
})

describe('searches for contraband', () => {
  const guardAt = { lat: 17.5, lon: -78.5 }
  const guard: NpcShip = { id: 'indies-guard', at: guardAt, restDays: 0 }
  const quarry = (hasContraband: boolean) => ({
    at: { lat: 17.6, lon: -78.4 },
    next: { lat: 17.7, lon: -78.3 },
    canBeSpotted: true,
    isWanted: false,
    hasContraband,
  })

  it('the guard gives chase only to a captain with smuggled goods aboard', () => {
    const always = () => 0
    const clean = pursuePlayer([guard], quarry(false), always)
    expect(clean.fleet[0]?.chase).toBeUndefined()
    const smuggler = pursuePlayer([guard], quarry(true), always)
    expect(smuggler.fleet[0]?.chase?.target).toBe('player')
    const armada: NpcShip = { id: 'armada', at: guardAt, restDays: 0 }
    expect(pursuePlayer([armada], quarry(true), always).fleet[0]?.chase).toBeUndefined()
  })

  it('goods bought from smugglers are marked until they leave the hold', () => {
    const bought = buyGoods(inPort(), 'tobacco', 10)
    if (!bought.ok) throw new Error(bought.error)
    expect(contrabandAboard(bought.state)).toEqual(['tobacco'])
    const sold = sellGoods(bought.state, 'tobacco', 10)
    if (!sold.ok) throw new Error(sold.error)
    expect(contrabandAboard(sold.state)).toEqual([])
    const licensed = buyGoods(inPort({ licenceUntil: 1e9 }), 'tobacco', 10)
    if (!licensed.ok) throw new Error(licensed.error)
    expect(contrabandAboard(licensed.state)).toEqual([])
  })

  const success = (outcome: { ok: true; state: GameState } | { ok: false; error: string }) => {
    if (!outcome.ok) throw new Error(outcome.error)
    return outcome.state
  }

  it('keeps marks through partial transfers and confiscates only the smuggled units', () => {
    const port = success(buyWarehouseHere(inPort()))
    const stored = success(buyGoodsToStore(port, 'tobacco', 5))
    expect(contrabandAboard(stored)).toEqual([])
    expect(stored.estate.warehouses.havana?.tobacco.smuggled).toBe(5)
    const loaded = success(takeGoodsHere(stored, 'tobacco', 3))
    expect(contrabandAboard(loaded)).toEqual(['tobacco'])
    expect(loaded.estate.warehouses.havana?.tobacco.smuggled).toBe(2)
    const mixed = success(buyGoods({ ...loaded, licenceUntil: 10 }, 'tobacco', 4))
    const searched = success(payOffEncounter({
      ...mixed,
      location: { kind: 'sea', at: guardAt },
      encounter: { foe: 'indies-guard', inspection: true },
    }))
    expect(searched.player.cargo.tobacco.quantity).toBe(4)
    expect(contrabandAboard(searched)).toEqual([])
    expect(searched.estate.warehouses.havana?.tobacco.smuggled).toBe(2)
  })

  it('cannot clear a mark by storing everything, trading, then loading it again', () => {
    const port = success(buyWarehouseHere(inPort()))
    const bought = success(buyGoods(port, 'tobacco', 5))
    const stored = success(storeGoodsHere(bought, 'tobacco', 5))
    expect(contrabandAboard(stored)).toEqual([])
    const traded = success(buyGoods({ ...stored, licenceUntil: 10 }, 'tobacco', 2))
    expect(contrabandAboard(traded)).toEqual([])
    const saved = JSON.stringify(traded)
    const restored = loadGame({ getItem: () => saved, setItem: () => {}, removeItem: () => {} })
    if (!restored) throw new Error('save lost')
    const loaded = success(takeGoodsHere(restored, 'tobacco', 5))
    expect(loaded.player.cargo.tobacco).toMatchObject({ quantity: 7, smuggled: 5 })
    const sold = success(sellGoods(loaded, 'tobacco', 4))
    expect(sold.player.cargo.tobacco.smuggled).toBe(1)
    expect(contrabandAboard(success(sellGoods(sold, 'tobacco', 1)))).toEqual([])
  })

  it('migrates the old whole-lot flag without marking empty goods', () => {
    const base = success(buyGoods(inPort({ licenceUntil: 10 }), 'tobacco', 3))
    const saved = JSON.stringify({ ...base, version: 26, contraband: ['tobacco', 'wood'] })
    const restored = loadGame({ getItem: () => saved, setItem: () => {}, removeItem: () => {} })
    expect(restored?.player.cargo.tobacco.smuggled).toBe(3)
    expect(restored?.player.cargo.wood.smuggled).toBeUndefined()
    expect(restored).not.toHaveProperty('contraband')
  })

  it('giving up the goods ends the search; firing on the guard makes an outlaw', () => {
    const bought = buyGoods(inPort(), 'tobacco', 10)
    if (!bought.ok) throw new Error(bought.error)
    const stopped: GameState = {
      ...bought.state,
      location: { kind: 'sea', at: guardAt },
      encounter: { foe: 'indies-guard', inspection: true },
    }
    const gold = stopped.player.gold
    const searched = payOffEncounter(stopped)
    if (!searched.ok) throw new Error(searched.error)
    expect(searched.state.player.cargo.tobacco.quantity).toBe(0)
    expect(searched.state.player.gold).toBe(gold)
    expect(contrabandAboard(searched.state)).toEqual([])
    expect(searched.state.encounter).toBeUndefined()
    expect(isWanted(searched.state)).toBe(false)
    const fought = fightEncounter(stopped)
    if (!fought.ok) throw new Error(fought.error)
    expect(isWanted(fought.state)).toBe(true)
  })
})

describe('an old save', () => {
  it('gets the Caribbean ships and keeps its own', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const game = createGame(1)
    const fleet = game.fleet
      .filter((ship) => !(CARIBBEAN_NPCS as readonly NpcId[]).includes(ship.id))
      .map((ship) => (ship.id === 'anna' ? { ...ship, restDays: 9 } : ship))
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, version: 24, fleet }))
    const loaded = loadGame(storage)
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    expect(loaded?.fleet.find((ship) => ship.id === 'anna')?.restDays).toBe(9)
    for (const id of CARIBBEAN_NPCS) expect(loaded?.fleet.some((ship) => ship.id === id)).toBe(true)
  })
})
