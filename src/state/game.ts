import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { STARTING_SHIP_SPEED } from '../data/player.ts'
import { advanceMarketDay, createMarket, type MarketState, type PortStocks } from '../engine/market.ts'
import { withRng, type RngState } from '../engine/rng.ts'
import { buy, createPlayer, sell, type Player, type TradeError } from '../engine/trade.ts'
import { findRoute, travelDays, type Route } from '../engine/travel.ts'

/** Bump when the shape of GameState changes, so old saves can be detected. */
export const GAME_STATE_VERSION = 2

export const STARTING_PORT: PortId = 'lisbon'

/** The whole game as one plain, JSON-serializable object. */
export type GameState = {
  version: typeof GAME_STATE_VERSION
  day: number
  portId: PortId
  market: MarketState
  player: Player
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
  | { ok: true; state: GameState; voyage: Voyage }
  | { ok: false; error: 'already-in-port' }

export type TradeOutcome =
  | { ok: true; state: GameState; total: number; profit: number }
  | { ok: false; error: TradeError }

export const createGame = (seed: number): GameState => ({
  version: GAME_STATE_VERSION,
  day: 1,
  portId: STARTING_PORT,
  market: createMarket(),
  player: createPlayer(),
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

export const advanceDay = (state: GameState): GameState => {
  const [market, rngState] = withRng(state.rngState, (rng) => advanceMarketDay(state.market, rng))
  return { ...state, day: state.day + 1, market, rngState }
}

/** Route and days at sea from the current port, for the map before setting sail. */
export const planVoyage = (state: GameState, to: PortId): Voyage => {
  const route = findRoute(state.portId, to)
  return { from: state.portId, to, route, days: travelDays(route.distance, state.shipSpeed) }
}

/**
 * Sail to another port: the player remembers the market they leave, every
 * day at sea passes for the whole world, and the ship arrives in `to`.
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
  for (let day = 0; day < voyage.days; day++) atSea = advanceDay(atSea)
  return { ok: true, state: { ...atSea, portId: to }, voyage }
}
