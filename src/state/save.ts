import { PORT_IDS, marketDepth, type PortId } from '../data/ports.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import { STARTING_FOOD_DAYS } from '../data/supplies.ts'
import { rationCapacity, type Stores } from '../engine/supplies.ts'
import { withPlainShipNames } from '../engine/convoys.ts'
import { createGame, GAME_STATE_VERSION, type GameState } from './game.ts'

/** Where the game keeps its one save in the browser. */
export const SAVE_KEY = 'cargo-and-cannons/save'

/** The part of the browser's storage the save needs; tests hand in a plain object. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Turns saves written by older versions into the current shape. Each entry
 * lifts a save from its version to the next one; version 13 was the first saved.
 */
const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  /** Version 14 opened the banks: an empty account. */
  13: (old) => ({ ...old, bank: { deposit: 0 } }),
  /** Version 15 added eight ports and three goods: fill them in from a fresh world. */
  14: (old) => withNewPortsAndGoods(old),
  /** Version 16 put more ships to sea: the new ones join the old fleet where a fresh world has them. */
  15: (old) => withNewShips(old),
  /** Version 17 brought countries' reputation: every country starts neutral. */
  16: (old) => ({ ...old, reputation: {} }),
  /** Version 18 started the captain's career: no experience, no skills yet. */
  17: (old) => ({ ...old, career: { xp: 0, skills: [] } }),
  /** Version 19 gave the ship a store room: a month's food for whoever is aboard. */
  18: (old) => ({ ...old, stores: startingStores(old) }),
  /** Version 20 put wreckage on the map: none drifting yet. */
  19: (old) => ({ ...old, wrecks: [] }),
  /** Version 21 deepened the great markets: their stocks grow to match, so prices stay put. */
  20: (old) => withDeeperMarkets(old),
  /** Version 22 opened the Atlantic (Angra, Ribeira Grande, Elmina) and Arkhangelsk, and brought ivory. */
  21: (old) => withNewPortsAndGoods(old, { deepened: true }),
  /** Version 23 put Atlantic merchants, English privateers and a Portuguese squadron to sea. */
  22: (old) => withNewShips(old),
  /** Version 24 opened the New World (Havana, Veracruz, Cartagena, Salvador, Recife) and its four goods. */
  23: (old) => withNewPortsAndGoods(old, { deepened: true }),
  /** Version 25 put the Caribbean's merchants, corsairs, the Indies guard and the silver fleet to sea. */
  24: (old) => withNewShips(old),
  /** Version 26 opened the Indian Ocean (Mozambique to Colombo) and its four goods. */
  25: (old) => withNewPortsAndGoods(old, { deepened: true }),
}

/** Ships a fresh world has and the old save lacks join the old fleet. */
const withNewShips = (old: Table): Table => {
  const fleet = Array.isArray(old.fleet) ? old.fleet : []
  const known = new Set(fleet.map((ship) => tableOf(ship).id))
  const fresh = createGame(1).fleet.filter((ship) => !known.has(ship.id))
  return { ...old, fleet: [...fleet, ...fresh] }
}

/** A port's stocks scaled by `times` its market depth, leaving anything odd alone. */
const scaleStocks = (port: string, stocks: unknown, times: (depth: number) => number): Table => {
  const factor = times(isPortId(port) ? marketDepth(port) : 1)
  return Object.fromEntries(
    Object.entries(tableOf(stocks)).map(([good, stock]) => [
      good,
      typeof stock === 'number' ? stock * factor : stock,
    ]),
  )
}

const deepen = (port: string, stocks: unknown): Table => scaleStocks(port, stocks, (d) => d)
const shallow = (port: string, stocks: unknown): Table => scaleStocks(port, stocks, (d) => 1 / d)

/** Every stock in a big market, today's and remembered, times that market's depth. */
const withDeeperMarkets = (old: Table): Table => {
  const market = tableOf(old.market)
  const seen = tableOf(old.seenMarkets)
  return {
    ...old,
    market: Object.fromEntries(
      Object.entries(market).map(([port, stocks]) => [port, deepen(port, stocks)]),
    ),
    seenMarkets: Object.fromEntries(
      Object.entries(seen).map(([port, sighting]) => [
        port,
        { ...tableOf(sighting), stocks: deepen(port, tableOf(sighting).stocks) },
      ]),
    ),
  }
}

const isPortId = (value: string): value is PortId => (PORT_IDS as readonly string[]).includes(value)

/** Food for the save's own crew and ship, as a new captain gets it. */
const startingStores = (old: Table): Stores => {
  const ship = tableOf(old.ship)
  const crew = tableOf(old.crew)
  const type = isShipType(ship.type) ? ship.type : 'hoy'
  const sailors = typeof crew.sailors === 'number' ? crew.sailors : 0
  const mouths = sailors + (crew.navigator ? 1 : 0) + (crew.merchant ? 1 : 0)
  return { provisions: Math.min(rationCapacity(type), mouths * STARTING_FOOD_DAYS) }
}

const isShipType = (value: unknown): value is ShipTypeId =>
  typeof value === 'string' && Object.hasOwn(SHIP_TYPES, value)

type Table = Record<string, unknown>

const tableOf = (value: unknown): Table => (isRecord(value) ? value : {})

/** Every key of `fresh`, with the old value kept wherever there was one. */
const fillIn = (fresh: Table, old: unknown): Table => ({ ...fresh, ...tableOf(old) })

/** Each entry of `old` merged over `fresh`, plus entries `fresh` has that `old` lacks. */
const fillEach = (fresh: Table, old: unknown): Table => {
  const before = tableOf(old)
  const keys = new Set([...Object.keys(fresh), ...Object.keys(before)])
  return Object.fromEntries([...keys].map((key) => [key, fillIn(tableOf(fresh[key]), before[key])]))
}

/**
 * New ports and goods filled in from a fresh world, everything old kept. Before
 * version 21 the great markets were shallow, so fresh stocks are made so too.
 */
const withNewPortsAndGoods = (old: Table, { deepened = false } = {}): Table => {
  const fresh = createGame(1) as unknown as Table
  const freshMarket = Object.fromEntries(
    Object.entries(tableOf(fresh.market)).map(([port, stocks]) => [
      port,
      deepened ? tableOf(stocks) : shallow(port, stocks),
    ]),
  )
  const freshCargo = tableOf(tableOf(fresh.player).cargo)
  const player = tableOf(old.player)
  const estate = tableOf(old.estate)
  const warehouses = tableOf(estate.warehouses)
  const seen = tableOf(old.seenMarkets)
  return {
    ...old,
    market: fillEach(freshMarket, old.market),
    yards: fillIn(tableOf(fresh.yards), old.yards),
    ...(old.towns === undefined ? {} : { towns: fillIn(tableOf(fresh.towns), old.towns) }),
    player: { ...player, cargo: fillIn(freshCargo, player.cargo) },
    estate: {
      ...estate,
      warehouses: Object.fromEntries(
        Object.entries(warehouses).map(([port, cargo]) => [port, fillIn(freshCargo, cargo)]),
      ),
    },
    seenMarkets: Object.fromEntries(
      Object.entries(seen).map(([port, sighting]) => {
        const { stocks } = tableOf(sighting)
        return [port, { ...tableOf(sighting), stocks: fillIn(tableOf(freshMarket[port]), stocks) }]
      }),
    ),
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const upgrade = (saved: Record<string, unknown>): Record<string, unknown> | undefined => {
  let state = saved
  while (state.version !== GAME_STATE_VERSION) {
    const version = state.version
    if (typeof version !== 'number') return undefined
    const lift = MIGRATIONS[version]
    if (!lift) return undefined
    state = { ...lift(state), version: version + 1 }
  }
  return state
}

/** The few fields every screen reads first: a save without them is not a game. */
const looksLikeGame = (state: Record<string, unknown>): state is GameState =>
  typeof state.day === 'number' &&
  isRecord(state.captain) &&
  isRecord(state.bank) &&
  isRecord(state.player) &&
  isRecord(state.location) &&
  isRecord(state.ship)

/**
 * A battle saved mid-fight before ranges and rigging came in: it carries on at
 * musket shot with whole sails and a fresh log, since old rounds cannot be told.
 */
const withRangedBattle = (state: Record<string, unknown>): Record<string, unknown> => {
  const encounter = state.encounter
  if (!isRecord(encounter) || !isRecord(encounter.battle) || 'range' in encounter.battle)
    return state
  const { aimed: _aimed, ...battle } = encounter.battle
  const enemy = isRecord(battle.enemy) ? battle.enemy : {}
  const { aimed: _enemyAimed, ...side } = enemy
  return {
    ...state,
    encounter: {
      ...encounter,
      battle: { ...battle, range: 'near', rigging: 1, enemy: { ...side, rigging: 1 }, log: [] },
    },
  }
}

/** The saved game, brought up to date, or undefined when there is none or it cannot be read. */
export const loadGame = (storage: SaveStorage | undefined): GameState | undefined => {
  try {
    const text = storage?.getItem(SAVE_KEY)
    if (!text) return undefined
    const saved: unknown = JSON.parse(text)
    if (!isRecord(saved)) return undefined
    const upgraded = upgrade(saved)
    const state = upgraded && withRangedBattle(upgraded)
    if (!state || !looksLikeGame(state)) return undefined
    const convoys = withPlainShipNames(state.convoys, state.captain.shipName)
    return convoys && convoys !== state.convoys ? { ...state, convoys } : state
  } catch {
    return undefined
  }
}

/** Writes the game over the old save; a full or blocked storage just leaves the old one. */
export const saveGame = (storage: SaveStorage | undefined, state: GameState): void => {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(state))
  } catch {
    // Private windows and full disks refuse to store; the game goes on unsaved.
  }
}

export const deleteSave = (storage: SaveStorage | undefined): void => {
  try {
    storage?.removeItem(SAVE_KEY)
  } catch {
    // Nothing to do: the save could not be reached either way.
  }
}

/** The browser's storage, or undefined where there is none (tests, locked-down browsers). */
export const browserStorage = (): SaveStorage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}
