import { describe, expect, it } from 'vitest'
import { BANKS, FAR_BILL_OF_EXCHANGE_FEE } from '../src/data/bank.ts'
import { GOODS } from '../src/data/goods.ts'
import { isColonialPort } from '../src/data/licences.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { MARKET_SCALE, PORTS, PORT_IDS, hopsFromHome, tradedGoods, type PortId } from '../src/data/ports.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { createBank, withdrawalFee } from '../src/engine/bank.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { GAME_STATE_VERSION, START_PORTS, createGame, tradeRightHere, type GameState } from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const INDIAN: readonly PortId[] = ['mozambique', 'mocha', 'hormuz', 'surat', 'goa', 'cochin', 'colombo']
const INDIAN_GOODS = ['calico', 'indigo', 'coffee', 'fineSpices'] as const

const inPort = (portId: PortId): GameState => ({
  ...createGame(1),
  location: { kind: 'port', portId },
  quietUntil: 1e9,
})

describe('the Indian Ocean', () => {
  it('has seven ports reachable by sea from Lisbon round the Cape', () => {
    for (const portId of INDIAN) {
      expect(PORTS[portId].region).toBe('indian')
      const path = findSeaPath(PORT_POSITIONS.lisbon, PORT_POSITIONS[portId])
      expect(path).toBeDefined()
      // round Africa, not through Suez
      expect(Math.min(...(path?.points ?? []).map((p) => p.lat))).toBeLessThan(-30)
    }
  }, 60_000)

  it('makes its own goods, each wanted somewhere in Europe', () => {
    expect(PORTS.surat.produces).toEqual(expect.arrayContaining(['calico', 'indigo']))
    expect(PORTS.mocha.produces).toContain('coffee')
    expect(PORTS.colombo.produces).toContain('fineSpices')
    for (const goodId of INDIAN_GOODS) {
      expect(GOODS[goodId].home).toBe('indian')
      const buyers = PORT_IDS.filter((port) => (PORTS[port].consumes as readonly string[]).includes(goodId))
      expect(buyers.some((port) => PORTS[port].region === 'europe')).toBe(true)
      for (const port of buyers) expect(tradedGoods(port)).toContain(goodId)
    }
  })

  it('prices Malabar pepper as at home, and Indian goods dearest in Europe', () => {
    expect(hopsFromHome('goa', 'spices')).toBe(0)
    expect(hopsFromHome('lisbon', 'spices')).toBe(0)
    expect(hopsFromHome('lisbon', 'fineSpices')).toBe(3)
    expect(hopsFromHome('goa', 'wine')).toBe(3)
    expect(hopsFromHome('havana', 'wine')).toBe(2)
  })

  it('wants European silver and cloth', () => {
    const buyers = (goodId: string) =>
      INDIAN.filter((port) => (PORTS[port].consumes as readonly string[]).includes(goodId))
    expect(buyers('silver').length).toBeGreaterThanOrEqual(3)
    expect(buyers('cloth').length).toBeGreaterThanOrEqual(2)
  })

  it('asks a licence only in the Portuguese ports, not in Mughal Surat or Ottoman Mocha', () => {
    for (const portId of ['mozambique', 'hormuz', 'goa', 'cochin', 'colombo'] as const) {
      expect(isColonialPort(portId)).toBe(true)
      expect(tradeRightHere(inPort(portId), portId)).toBe('smuggling')
    }
    expect(PORT_STATE.surat).toBe('mughal')
    expect(PORT_STATE.mocha).toBe('ottoman')
    expect(tradeRightHere(inPort('surat'), 'surat')).toBe('open')
    expect(tradeRightHere(inPort('mocha'), 'mocha')).toBe('open')
  })

  it('has a bank at Goa that draws a Lisbon deposit at the far bill of exchange', () => {
    expect(BANKS.goa).toBeDefined()
    const fromLisbon = { ...createBank(), deposit: 1000, depositPort: 'lisbon' as const }
    expect(withdrawalFee(fromLisbon, 'goa', 1000)).toBe(1000 * FAR_BILL_OF_EXCHANGE_FEE)
  })

  it('never starts a new game there', () => {
    for (const portId of INDIAN) expect(START_PORTS).not.toContain(portId)
  })
})

describe('saves from before the Indian Ocean', () => {
  it('get its ports, yards, towns and goods, keeping everything old', () => {
    const items = new Map<string, string>()
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    }
    const game = createGame(1)
    const strip = <T extends object>(table: T): Partial<T> =>
      Object.fromEntries(
        Object.entries(table).filter(([key]) => !(INDIAN as readonly string[]).includes(key)),
      ) as Partial<T>
    const oldGoods = (stocks: object) =>
      Object.fromEntries(
        Object.entries(stocks).filter(([good]) => !(INDIAN_GOODS as readonly string[]).includes(good)),
      )
    const market = Object.fromEntries(
      Object.entries(strip(game.market)).map(([port, stocks]) => [
        port,
        { ...oldGoods(stocks), wine: port === 'genoa' ? 777 : stocks.wine },
      ]),
    )
    const old = {
      ...game,
      version: 25,
      market,
      yards: strip(game.yards),
      towns: strip(game.towns ?? {}),
      player: { ...game.player, cargo: oldGoods(game.player.cargo) },
    }
    storage.setItem(SAVE_KEY, JSON.stringify(old))
    const loaded = loadGame(storage)
    expect(loaded?.version).toBe(GAME_STATE_VERSION)
    // Kept, then thinned with every market at version 31.
    expect(loaded?.market.genoa.wine).toBeCloseTo(777 * MARKET_SCALE)
    expect(loaded?.market.surat.calico).toBe(game.market.surat.calico)
    expect(loaded?.market.venice.coffee).toBe(game.market.venice.coffee)
    expect(loaded?.player.cargo.indigo.quantity).toBe(0)
    expect(loaded?.yards.goa).toEqual(game.yards.goa)
    expect(loaded?.towns?.colombo).toEqual(game.towns?.colombo)
  })
})
