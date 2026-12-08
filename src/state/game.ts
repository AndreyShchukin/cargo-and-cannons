import type { GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { advanceMarketDay, createMarket, type MarketState } from '../engine/market.ts'
import { withRng, type RngState } from '../engine/rng.ts'
import { buy, createPlayer, sell, type Player, type TradeError } from '../engine/trade.ts'

/** Bump when the shape of GameState changes, so old saves can be detected. */
export const GAME_STATE_VERSION = 1

export const STARTING_PORT: PortId = 'lisbon'

/** The whole game as one plain, JSON-serializable object. */
export type GameState = {
  version: typeof GAME_STATE_VERSION
  day: number
  portId: PortId
  market: MarketState
  player: Player
  rngState: RngState
}

export type TradeOutcome =
  | { ok: true; state: GameState; total: number; profit: number }
  | { ok: false; error: TradeError }

export const createGame = (seed: number): GameState => ({
  version: GAME_STATE_VERSION,
  day: 1,
  portId: STARTING_PORT,
  market: createMarket(),
  player: createPlayer(),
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

/** Instant move for testing until the map and travel time arrive (evening 5). */
export const moveToPort = (state: GameState, portId: PortId): GameState => ({ ...state, portId })
