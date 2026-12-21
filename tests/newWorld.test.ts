import { describe, expect, it } from 'vitest'
import { BANKS, BILL_OF_EXCHANGE_FEE, FAR_BILL_OF_EXCHANGE_FEE } from '../src/data/bank.ts'
import { GOODS } from '../src/data/goods.ts'
import {
  LICENCE_DAYS,
  LICENCE_BASE_PRICE,
  LICENCE_PRICE_PER_POINT,
  SMUGGLER_CUT,
  SMUGGLING_STANDING_LOSS,
  isColonialPort,
} from '../src/data/licences.ts'
import { MARKET_SCALE, PORTS, PORT_IDS, tradedGoods, type PortId } from '../src/data/ports.ts'
import { PORT_STATE } from '../src/data/states.ts'
import { createBank, withdrawalFee } from '../src/engine/bank.ts'
import { findSeaPath } from '../src/engine/navigation.ts'
import { PORT_POSITIONS } from '../src/data/map.ts'
import { licencePrice } from '../src/engine/licences.ts'
import { amendsPrice, FRIENDLY_FROM, REPUTATION_LIMIT, standingWith } from '../src/engine/reputation.ts'
import { quoteBuy } from '../src/engine/trade.ts'
import {
  GAME_STATE_VERSION,
  START_PORTS,
  buyGoods,
  buyLicenceHere,
  createGame,
  termsIn,
  tradeRightHere,
  type GameState,
} from '../src/state/game.ts'
import { SAVE_KEY, loadGame } from '../src/state/save.ts'

const NEW_WORLD: readonly PortId[] = ['havana', 'veracruz', 'cartagena', 'salvador', 'recife']

const inPort = (portId: PortId, patch: Partial<GameState> = {}): GameState => ({
  ...createGame(1),
  location: { kind: 'port', portId },
  quietUntil: 1e9,
  ...patch,
})

describe('the New World', () => {
  it('has five Spanish-crown ports reachable by sea from Seville', () => {
    for (const portId of NEW_WORLD) {
      expect(PORTS[portId].region).toBe('newWorld')
      expect(PORT_STATE[portId]).toBe('spain')
      expect(isColonialPort(portId)).toBe(true)
      expect(findSeaPath(PORT_POSITIONS.seville, PORT_POSITIONS[portId])).toBeDefined()
    }
  }, 60_000)

  it('makes its own goods and sells them dear in the European ports that want them', () => {
    expect(PORTS.veracruz.produces).toEqual(expect.arrayContaining(['silver', 'cochineal', 'cocoa']))
    expect(PORTS.havana.produces).toContain('tobacco')
    for (const goodId of ['tobacco', 'silver', 'cochineal', 'cocoa'] as const) {
      expect(GOODS[goodId].home).toBe('newWorld')
      const buyers = PORT_IDS.filter((port) => (PORTS[port].consumes as readonly string[]).includes(goodId))
      expect(buyers.some((port) => PORTS[port].region === 'europe')).toBe(true)
      for (const port of buyers) expect(tradedGoods(port)).toContain(goodId)
    }
  })

  it('never starts a new game there', () => {
    for (const portId of NEW_WORLD) expect(START_PORTS).not.toContain(portId)
  })
})

describe('licences and smuggling', () => {
  it('lets a stranger trade only through smugglers, at worse prices and lost standing', () => {
    const game = inPort('havana')
    expect(tradeRightHere(game, 'havana')).toBe('smuggling')
    expect(tradeRightHere(game, 'lisbon')).toBe('open')
    const fair = termsIn({ ...game, licenceUntil: 1e9 }, 'havana')
    const smuggled = termsIn(game, 'havana')
    expect(smuggled.buyDiscount).toBeCloseTo(fair.buyDiscount - SMUGGLER_CUT)
    expect(smuggled.spread).toBeCloseTo(fair.spread + SMUGGLER_CUT)
    const bought = buyGoods(game, 'tobacco', 5)
    if (!bought.ok) throw new Error(bought.error)
    expect(standingWith(bought.state.reputation, 'spain')).toBe(-SMUGGLING_STANDING_LOSS)
    expect(bought.total).toBeGreaterThan(
      quoteBuy(game.market, 'havana', 'tobacco', 5, fair) * (1 + SMUGGLER_CUT * 0.9),
    )
  })

  it('changes the quote for every point of Spanish standing up to free trade', () => {
    expect(licencePrice({})).toBe(8_000)
    expect(licencePrice({ spain: -100 })).toBe(16_000)
    expect(licencePrice({ spain: -25 })).toBe(10_000)
    expect(licencePrice({ spain: 24 })).toBe(6_080)
    for (let n = -REPUTATION_LIMIT; n < FRIENDLY_FROM - 1; n++) {
      expect(licencePrice({ spain: n }) - licencePrice({ spain: n + 1 })).toBe(80)
    }
    // Buying back lost standing first must not be a cheaper route to the same licence.
    const bad = { spain: -25 }
    expect(licencePrice(bad)).toBeLessThan(licencePrice({}) + amendsPrice(bad, 'spain'))
  })

  it('uses the current price in a second colony at renewal, without changing the active term', () => {
    const state = inPort('salvador', {
      day: 30, reputation: { spain: -25 }, player: { ...createGame(1).player, gold: 17_200 },
    })
    const first = buyLicenceHere(state)
    if (!first.ok) throw new Error(first.error)
    expect(first.state.player.gold).toBe(7_200)
    expect(first.state.reputation).toEqual(state.reputation)
    const renewal = {
      ...first.state, day: 50, location: { kind: 'port', portId: 'goa' }, reputation: { spain: 10 },
    } as const
    const next = buyLicenceHere(renewal)
    if (!next.ok) throw new Error(next.error)
    expect(next.state.player.gold).toBe(0)
    expect(next.state.licenceUntil).toBe(30 + 2 * LICENCE_DAYS)
    expect(next.state.reputation).toEqual(renewal.reputation)
  })

  it('rejects a one-ducat shortfall and reprices an expired licence after smuggling', () => {
    const game = inPort('salvador', {
      day: 120, licenceUntil: 120, player: { ...createGame(1).player, gold: 20_000 },
    })
    const purchase = buyGoods(game, 'sugar', 1)
    if (!purchase.ok) throw new Error(purchase.error)
    const price = LICENCE_BASE_PRICE + LICENCE_PRICE_PER_POINT
    expect(licencePrice(purchase.state.reputation)).toBe(price)
    const short = { ...purchase.state, player: { ...purchase.state.player, gold: price - 1 } }
    expect(buyLicenceHere(short)).toEqual({ ok: false, error: 'not-enough-gold' })
    expect(short.licenceUntil).toBe(120)
    const licence = buyLicenceHere(purchase.state)
    if (!licence.ok) throw new Error(licence.error)
    expect(licence.state.player.gold).toBe(purchase.state.player.gold - price)
    expect(licence.state.licenceUntil).toBe(120 + LICENCE_DAYS)
  })

  it('sells a year licence that makes trade lawful, and extends it', () => {
    const game = inPort('veracruz', {
      day: 10, player: { ...createGame(1).player, gold: 2 * LICENCE_BASE_PRICE },
    })
    const first = buyLicenceHere(game)
    if (!first.ok) throw new Error(first.error)
    expect(first.state.player.gold).toBe(game.player.gold - LICENCE_BASE_PRICE)
    expect(first.state.licenceUntil).toBe(10 + LICENCE_DAYS)
    expect(tradeRightHere(first.state, 'veracruz')).toBe('licence')
    const bought = buyGoods(first.state, 'silver', 3)
    if (!bought.ok) throw new Error(bought.error)
    expect(bought.state.reputation).toEqual(first.state.reputation)
    const second = buyLicenceHere(first.state)
    if (!second.ok) throw new Error(second.error)
    expect(second.state.licenceUntil).toBe(10 + 2 * LICENCE_DAYS)
    expect(tradeRightHere({ ...first.state, day: 10 + LICENCE_DAYS }, 'veracruz')).toBe('smuggling')
  })

  it('needs no licence for a friend of Spain, and sells none outside the colonies', () => {
    expect(tradeRightHere(inPort('havana', { reputation: { spain: 30 } }), 'havana')).toBe('friend')
    const lisbon = buyLicenceHere(inPort('lisbon'))
    expect(lisbon.ok).toBe(false)
    const poor = buyLicenceHere(inPort('havana', { player: { ...createGame(1).player, gold: 10 } }))
    expect(poor).toEqual({ ok: false, error: 'not-enough-gold' })
  })
})

describe('the bank at Havana', () => {
  it('draws a deposit across the ocean at a dearer bill of exchange', () => {
    expect(BANKS.havana).toBeDefined()
    const fromSeville = { ...createBank(), deposit: 1000, depositPort: 'seville' as const }
    expect(withdrawalFee(fromSeville, 'havana', 1000)).toBe(1000 * FAR_BILL_OF_EXCHANGE_FEE)
    expect(withdrawalFee(fromSeville, 'lisbon', 1000)).toBe(1000 * BILL_OF_EXCHANGE_FEE)
    expect(withdrawalFee(fromSeville, 'seville', 1000)).toBe(0)
  })
})

describe('saves from before the New World', () => {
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
        Object.entries(table).filter(([key]) => !(NEW_WORLD as readonly string[]).includes(key)),
      ) as Partial<T>
    const oldGoods = (stocks: object) =>
      Object.fromEntries(
        Object.entries(stocks).filter(
          ([good]) => !['tobacco', 'silver', 'cochineal', 'cocoa'].includes(good),
        ),
      )
    const market = Object.fromEntries(
      Object.entries(strip(game.market)).map(([port, stocks]) => [
        port,
        { ...oldGoods(stocks), wine: port === 'genoa' ? 777 : stocks.wine },
      ]),
    )
    const old = {
      ...game,
      version: 23,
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
    expect(loaded?.market.veracruz.silver).toBe(game.market.veracruz.silver)
    expect(loaded?.market.amsterdam.tobacco).toBe(game.market.amsterdam.tobacco)
    expect(loaded?.player.cargo.cocoa.quantity).toBe(0)
    expect(loaded?.yards.havana).toEqual(game.yards.havana)
    expect(loaded?.towns?.recife).toEqual(game.towns?.recife)
    expect(loaded?.licenceUntil).toBeUndefined()
  })
})
