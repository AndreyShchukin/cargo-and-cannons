import { FIRST_VOYAGES, FIRST_VOYAGE_MAX_DAYS, FIRST_VOYAGE_RESERVE_DAYS } from '../data/firstVoyages.ts'
import type { PortId } from '../data/ports.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { dailyBudget } from '../engine/budget.ts'
import { isShortHanded } from '../engine/crew.ts'
import { firstVoyageTip } from '../engine/rumours.ts'
import { foodDays } from '../engine/supplies.ts'
import { dockedPort, planVoyage, termsIn, toPort, type GameState } from './game.ts'

/** Passage costs are public. Only today's paid report unlocks a cargo recommendation. */
export const tavernVoyage = (game: GameState, about: PortId) => {
  const here = dockedPort(game)
  if (game.day !== 1 || !here || !FIRST_VOYAGES[here]) return undefined
  const plan = planVoyage(game, toPort(about))
  if (!plan) return undefined
  const { days } = plan
  const daily = dailyBudget(game).costs.reduce((sum, line) => sum + line.amount, 0)
  const expenses = daily * days
  const reserve = daily * FIRST_VOYAGE_RESERVE_DAYS
  const food = foodDays(game.stores, game.crew)
  const spareHands = game.crew.sailors - SHIP_TYPES[game.ship.type].crew.min
  const report = game.seenMarkets[about]
  const first = FIRST_VOYAGES[here] === about
  const feasible =
    days <= FIRST_VOYAGE_MAX_DAYS && food >= days && !isShortHanded(game.crew, game.ship.type)
  const tip = feasible && report?.day === game.day
    ? firstVoyageTip(
        game.market,
        game.player,
        { portId: here, terms: termsIn(game, here) },
        { portId: about, stocks: report.stocks, terms: termsIn(game, about) },
        expenses,
        reserve,
      )
    : undefined
  return { first, days, expenses, reserve, food, spareHands, tip }
}
