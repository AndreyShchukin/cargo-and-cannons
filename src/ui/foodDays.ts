import { rationFactorOf } from '../engine/career.ts'
import { foodDays } from '../engine/supplies.ts'
import type { GameState } from '../state/game.ts'

/** Days the food lasts, with what the cook and the captain's own thrift save. */
export const foodDaysOf = (game: GameState): number =>
  foodDays(game.stores, game.crew, rationFactorOf(game.career))
