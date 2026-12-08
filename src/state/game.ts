import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { STARTING_SHIP_SPEED } from '../data/player.ts'
import {
  advanceMarketDay,
  createMarket,
  type MarketState,
  type PortStocks,
} from '../engine/market.ts'
import { withRng, type RngState } from '../engine/rng.ts'
import {
  addReports,
  buyWorkshop,
  createEstate,
  produceDay,
  storeGoods,
  takeGoods,
  type BuyWorkshopError,
  type Estate,
  type EstateResult,
  type ProductionReport,
  type StorageError,
} from '../engine/production.ts'
import { buy, createPlayer, sell, type Player, type TradeError } from '../engine/trade.ts'
import type { WorkshopId } from '../data/workshops.ts'
import { findRoute, travelDays, type Route } from '../engine/travel.ts'

/** Bump when the shape of GameState changes, so old saves can be detected. */
export const GAME_STATE_VERSION = 3

export const STARTING_PORT: PortId = 'lisbon'

/** The whole game as one plain, JSON-serializable object. */
export type GameState = {
  version: typeof GAME_STATE_VERSION
  day: number
  portId: PortId
  market: MarketState
  player: Player
  /** Workshops and warehouses the player owns in ports. */
  estate: Estate
  /** Nautical miles per day at sea. */
  shipSpeed: number
  /**
   * What the player last saw in each port they left: stocks on the day of
   * departure. Prices elsewhere are known only from these, never live.
   */
  seenMarkets: Partial<Record<PortId, MarketSighting>>
  rngState: RngState
}

export type MarketSighting = { day: number; stocks: PortStocks }

export type Voyage = { from: PortId; to: PortId; route: Route; days: number }

export type SailOutcome =
  | {
      ok: true
      state: GameState
      voyage: Voyage
      /** What the player's workshops made while the ship was at sea. */
      made: ProductionReport
    }
  | { ok: false; error: 'already-in-port' }

export type TradeOutcome =
  | { ok: true; state: GameState; total: number; profit: number }
  | { ok: false; error: TradeError }

export type EstateOutcome<E> = { ok: true; state: GameState } | { ok: false; error: E }

export type DayOutcome = { state: GameState; made: ProductionReport }

export const createGame = (seed: number): GameState => ({
  version: GAME_STATE_VERSION,
  day: 1,
  portId: STARTING_PORT,
  market: createMarket(),
  player: createPlayer(),
  estate: createEstate(),
  shipSpeed: STARTING_SHIP_SPEED,
  seenMarkets: {},
  rngState: seed >>> 0,
})

const trade =
  (execute: typeof buy) =>
  (state: GameState, goodId: GoodId, quantity: number): TradeOutcome => {
    const { market, player, portId } = state
    const result = execute({ market, player, portId, goodId, quantity })
    if (!result.ok) return result
    return {
      ok: true,
      state: { ...state, market: result.market, player: result.player },
      total: result.total,
      profit: result.profit,
    }
  }

/** Buy in the port the player is in now. */
export const buyGoods = trade(buy)

/** Sell in the port the player is in now. */
export const sellGoods = trade(sell)

/** One day passes for the whole world: markets recover and workshops work. */
export const passDay = (state: GameState): DayOutcome => {
  const [market, rngState] = withRng(state.rngState, (rng) => advanceMarketDay(state.market, rng))
  const { estate, made } = produceDay(state.estate)
  return { state: { ...state, day: state.day + 1, market, rngState, estate }, made }
}

export const advanceDay = (state: GameState): GameState => passDay(state).state

const applyEstate = <E>(state: GameState, result: EstateResult<E>): EstateOutcome<E> =>
  result.ok
    ? { ok: true, state: { ...state, estate: result.estate, player: result.player } }
    : result

/** Buy a workshop in the port the player is in now. */
export const buyWorkshopHere = (
  state: GameState,
  workshopId: WorkshopId,
): EstateOutcome<BuyWorkshopError> =>
  applyEstate(
    state,
    buyWorkshop({ estate: state.estate, player: state.player, portId: state.portId, workshopId }),
  )

const storage =
  (move: typeof storeGoods) =>
  (state: GameState, goodId: GoodId, quantity: number): EstateOutcome<StorageError> =>
    applyEstate(
      state,
      move({ estate: state.estate, player: state.player, portId: state.portId, goodId, quantity }),
    )

/** Unload from the hold into the player's warehouse in this port. */
export const storeGoodsHere = storage(storeGoods)

/** Load from the player's warehouse in this port onto the ship. */
export const takeGoodsHere = storage(takeGoods)

/** Route and days at sea from the current port, for the map before setting sail. */
export const planVoyage = (state: GameState, to: PortId): Voyage => {
  const route = findRoute(state.portId, to)
  return { from: state.portId, to, route, days: travelDays(route.distance, state.shipSpeed) }
}

/**
 * Sail to another port: the player remembers the market they leave, every
 * day at sea passes for the whole world (workshops included), and the ship
 * arrives in `to`.
 */
export const sailTo = (state: GameState, to: PortId): SailOutcome => {
  if (to === state.portId) return { ok: false, error: 'already-in-port' }
  const voyage = planVoyage(state, to)
  const departed: GameState = {
    ...state,
    seenMarkets: {
      ...state.seenMarkets,
      [state.portId]: { day: state.day, stocks: state.market[state.portId] },
    },
  }
  let atSea = departed
  let made: ProductionReport = {}
  for (let day = 0; day < voyage.days; day++) {
    const passed = passDay(atSea)
    atSea = passed.state
    made = addReports(made, passed.made)
  }
  return { ok: true, state: { ...atSea, portId: to }, voyage, made }
}
