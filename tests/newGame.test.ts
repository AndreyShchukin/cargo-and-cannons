import { describe, expect, it } from 'vitest'
import {
  CAPTAIN_NAME_IDEAS,
  cleanName,
  DEFAULT_CAPTAIN,
  MAX_NAME_LENGTH,
  pickIdea,
  SHIP_NAME_IDEAS,
} from '../src/data/captain.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { MARKET_SCALE } from '../src/data/ports.ts'
import { isExplored } from '../src/engine/fog.ts'
import {
  createGame,
  sailTo,
  START_PORTS,
  STARTING_PORT,
  toPort,
  type GameState,
} from '../src/state/game.ts'
import { deleteSave, loadGame, readSave, SAVE_KEY, saveGame, type SaveStorage } from '../src/state/save.ts'

const memoryStorage = (): SaveStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

describe('new game setup', () => {
  it('names the captain and the ship as typed', () => {
    const game = createGame(1, { captainName: '  Ян   Сокіл ', shipName: 'Чайка' })
    expect(game.captain).toEqual({ name: 'Ян Сокіл', shipName: 'Чайка' })
  })

  it('falls back to default names when left blank', () => {
    expect(createGame(1, { captainName: '   ', shipName: '' }).captain).toEqual(DEFAULT_CAPTAIN)
    expect(createGame(1).captain).toEqual(DEFAULT_CAPTAIN)
  })

  it('cuts names too long for the HUD', () => {
    expect(cleanName('А'.repeat(60))).toHaveLength(MAX_NAME_LENGTH)
  })

  it('starts in the chosen port with its home waters known', () => {
    for (const portId of START_PORTS) {
      const game = createGame(7, { startPort: portId })
      expect(game.location).toEqual(toPort(portId))
      expect(isExplored(game.explored, PORT_POSITIONS[portId])).toBe(true)
    }
  })

  it('starts in the default port when none is chosen', () => {
    expect(createGame(7).location).toEqual(toPort(STARTING_PORT))
  })

  it('offers a different name each roll of the dice', () => {
    expect(pickIdea(SHIP_NAME_IDEAS, 'Надія', () => 0)).not.toBe('Надія')
    expect(CAPTAIN_NAME_IDEAS).toContain(pickIdea(CAPTAIN_NAME_IDEAS, '', () => 0.999))
  })
})

describe('save', () => {
  const voyaged = (): GameState => {
    const start = {
      ...createGame(3, { captainName: 'Ганна', startPort: 'genoa' }),
      quietUntil: 1e9,
    }
    const outcome = sailTo(start, toPort('lisbon'))
    if (!outcome.ok) throw new Error(outcome.error)
    return outcome.state
  }

  it('brings back the same game after a voyage', () => {
    const storage = memoryStorage()
    const game = voyaged()
    saveGame(storage, game)
    expect(loadGame(storage)).toEqual(game)
  })

  it('has nothing to load before the first save or after deleting it', () => {
    const storage = memoryStorage()
    expect(loadGame(storage)).toBeUndefined()
    saveGame(storage, createGame(1))
    deleteSave(storage)
    expect(loadGame(storage)).toBeUndefined()
  })

  it('ignores broken saves and saves from unknown versions', () => {
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, '{not json')
    expect(loadGame(storage)).toBeUndefined()
    storage.setItem(SAVE_KEY, JSON.stringify({ ...createGame(1), version: 2 }))
    expect(loadGame(storage)).toBeUndefined()
    storage.setItem(SAVE_KEY, JSON.stringify({ version: createGame(1).version }))
    expect(loadGame(storage)).toBeUndefined()
  })

  it('reports a failed write and can retry without losing the previous game', () => {
    const storage = memoryStorage()
    const first = createGame(1)
    const next = { ...first, day: 2 }
    expect(saveGame(storage, first)).toBe(true)
    const full = { ...storage, setItem: () => { throw new Error('full') } }
    expect(saveGame(full, next)).toBe(false)
    expect(loadGame(storage)).toEqual(first)
    expect(saveGame(storage, next)).toBe(true)
    expect(loadGame(storage)).toEqual(next)
  })

  it('rejects incomplete saves before they can reach the log book or map', () => {
    const storage = memoryStorage()
    const game = createGame(5)
    for (const patch of [
      { ship: {} },
      { ship: { ...game.ship, type: 'missing' } },
      { captain: { ...game.captain, name: {} } },
      { location: { kind: 'port', portId: 'missing' } },
      { location: { kind: 'sea', at: {} } },
      { player: { ...game.player, cargo: {} } },
      { market: { ...game.market, london: {} } },
      { voyage: { destination: toPort('london'), course: {} } },
      { crew: null },
    ]) {
      storage.setItem(SAVE_KEY, JSON.stringify({ ...game, ...patch }))
      expect(readSave(storage)).toEqual({ warning: 'damaged' })
    }
  })

  it('falls back to the last good snapshot, protects it on retry, and deletes both slots', () => {
    const storage = memoryStorage()
    const first = createGame(3)
    const second = { ...first, day: 2 }
    saveGame(storage, first)
    saveGame(storage, second)
    saveGame(storage, second)
    storage.setItem(SAVE_KEY, JSON.stringify({ ...second, ship: {} }))
    expect(readSave(storage)).toEqual({ game: first, warning: 'recovered' })
    expect(saveGame(storage, first)).toBe(true)
    storage.setItem(SAVE_KEY, '{')
    expect(loadGame(storage)).toEqual(first)
    deleteSave(storage)
    expect(readSave(storage)).toEqual({})
  })

  it('keeps the primary save usable when only the backup is over quota', () => {
    const storage = memoryStorage()
    const first = createGame(3)
    const second = { ...first, day: 2 }
    saveGame(storage, first)
    const oneSlot = {
      ...storage,
      setItem: (key: string, value: string) => {
        if (key !== SAVE_KEY) throw new Error('no space for a second snapshot')
        storage.setItem(key, value)
      },
    }
    expect(saveGame(oneSlot, second)).toBe(true)
    expect(loadGame(storage)).toEqual(second)
  })

  it('carries on when the browser refuses to store', () => {
    const refusing: SaveStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => undefined,
    }
    expect(saveGame(refusing, createGame(1))).toBe(false)
    expect(saveGame(undefined, createGame(1))).toBe(false)
    expect(readSave(refusing).warning).toBe('unavailable')
    expect(loadGame(refusing)).toBeUndefined()
    expect(loadGame(undefined)).toBeUndefined()
  })
})

describe('saves from before the new ports', () => {
  const NEW_PORTS = [
    'amsterdam',
    'london',
    'seville',
    'venice',
    'marseille',
    'lubeck',
    'bergen',
    'istanbul',
  ]
  const NEW_GOODS = ['salt', 'fish', 'furs']
  const drop = (table: Record<string, unknown>, keys: readonly string[]) =>
    Object.fromEntries(Object.entries(table).filter(([key]) => !keys.includes(key)))

  it('fills in the new ports and goods and keeps the old values', () => {
    const game = createGame(4, { startPort: 'gdansk' })
    const oldMarket = Object.fromEntries(
      Object.entries(game.market)
        .filter(([port]) => !NEW_PORTS.includes(port))
        .map(([port, stocks]) => [port, drop({ ...stocks, grain: 123 }, NEW_GOODS)]),
    )
    const old = {
      ...game,
      version: 14,
      market: oldMarket,
      yards: drop(game.yards, NEW_PORTS),
      player: { ...game.player, cargo: drop(game.player.cargo, NEW_GOODS) },
      seenMarkets: { lisbon: { day: 1, stocks: oldMarket.lisbon } },
    }
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify(old))
    const loaded = loadGame(storage)
    expect(loaded?.market.london.furs).toBe(game.market.london.furs)
    expect(loaded?.market.gdansk.grain).toBeCloseTo(123 * MARKET_SCALE)
    expect(loaded?.yards.amsterdam).toBeDefined()
    expect(loaded?.player.cargo.salt).toEqual({ quantity: 0, averageCost: 0 })
    expect(loaded?.seenMarkets.lisbon?.stocks.fish).toBeGreaterThan(0)
  })
})

describe('saves from before the bigger fleet', () => {
  it('puts the new ships to sea and keeps the old ones where they were', () => {
    const game = createGame(6)
    const oldFleet = game.fleet.slice(0, 12).map((ship) => ({ ...ship, at: { lat: 40, lon: -12 } }))
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify({ ...game, version: 15, fleet: oldFleet }))
    const loaded = loadGame(storage)
    expect(loaded?.fleet).toHaveLength(game.fleet.length)
    expect(loaded?.fleet[0]?.at).toEqual({ lat: 40, lon: -12 })
    expect(loaded?.fleet.map((ship) => ship.id)).toContain('royal-navy')
  })
})

describe('saves from before ranged battles', () => {
  it('carries a battle saved mid-fight on at musket shot with whole sails', () => {
    const game = createGame(6)
    const oldBattle = {
      foe: 'sale-rover',
      round: 2,
      maxRounds: 4,
      aimed: true,
      enemy: { hull: 50, cannons: 6, sailors: 30, aimed: false },
      log: [
        { ours: 'volley', theirs: 'manoeuvre', hullDealt: 10, hullTaken: 0, killed: 1, lost: 0 },
      ],
    }
    const storage = memoryStorage()
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({ ...game, encounter: { foe: 'sale-rover', battle: oldBattle } }),
    )
    const battle = loadGame(storage)?.encounter?.battle
    expect(battle?.range).toBe('near')
    expect(battle?.rigging).toBe(1)
    expect(battle?.enemy).toEqual({ hull: 50, cannons: 6, sailors: 30, rigging: 1 })
    expect(battle?.log).toEqual([])
    expect(battle?.round).toBe(2)
  })
})
