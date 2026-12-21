import { OVERDUE_RATE_PER_YEAR } from '../data/bank.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { WORKSHOPS, type WorkshopId } from '../data/workshops.ts'
import { STEWARDS } from '../data/stewards.ts'
import { depositsOf, loansOf, type Bank } from './bank.ts'
import { upkeepFactorOf, wageFactorOf, type Career } from './career.ts'
import { convoyDailyCost, convoysOf, recentProfit, type Convoys } from './convoys.ts'
import { dailyWages, type Crew } from './crew.ts'
import { warehouseLevelIn, warehouseUpkeep, type Estate } from './production.ts'
import { dailyRent, holdingIn } from './realEstate.ts'
import { dailyUpkeep, type OwnedShip } from './shipyard.ts'
import type { Towns } from './towns.ts'

/** Everything the summary of the player's affairs reads. */
export type Affairs = {
  day: number
  crew: Crew
  ship: OwnedShip
  career: Career
  estate: Estate
  convoys?: Convoys
  bank: Bank
  towns?: Towns
}

export type BudgetLine = { label: string; amount: number; note?: string }

/** A day's money: what goes out for sure, and what comes in as near as can be told. */
export type Budget = { costs: BudgetLine[]; income: BudgetLine[]; net: number }

/** Days a convoy's profits are averaged over: long enough for a round trip or two. */
export const CONVOY_PROFIT_DAYS = 30

/**
 * What the player's affairs cost and bring in a day. Costs are what the day
 * will take; income is the rent due, the bank's interest, convoys' recent
 * average and stewards' last day of trade, since markets change daily.
 */
export const dailyBudget = (affairs: Affairs): Budget => {
  const { crew, ship, career, estate, bank, towns, day } = affairs
  const convoys = convoysOf(affairs.convoys)
  const stewards = Object.values(estate.stewards ?? {})
  const loanInterest = loansOf(bank).reduce(
    (sum, loan) => sum + (loan.owed * (day > loan.ends ? OVERDUE_RATE_PER_YEAR : loan.rate)) / 365,
    0,
  )
  const depositInterest = depositsOf(bank).reduce(
    (sum, contract) => sum + (contract.principal * contract.rate) / 365,
    0,
  )

  const costs: BudgetLine[] = [
    { label: 'Команда', amount: dailyWages(crew, wageFactorOf(career)) },
    { label: 'Утримання корабля', amount: dailyUpkeep(ship.type, upkeepFactorOf(career)) },
    { label: 'Склади', amount: warehouseUpkeep(estate) },
    {
      label: 'Управителі',
      amount: stewards.reduce((sum, steward) => sum + STEWARDS[steward.skill].wage, 0),
    },
    {
      label: 'Конвої',
      amount: convoys.reduce((sum, convoy) => sum + convoyDailyCost(convoy, estate.perks), 0),
      note: 'капітани, матроси й утримання',
    },
    { label: 'Відсотки боргу', amount: Math.round(loanInterest) },
  ].filter((line) => line.amount > 0)

  const stewardTrade = stewards.reduce((sum, steward) => {
    const last = steward.last
    if (!last) return sum
    const sold = last.sold.reduce((total, deal) => total + deal.ducats, 0)
    const bought = last.bought.reduce((total, deal) => total + deal.ducats, 0)
    return sum + sold - bought
  }, 0)
  const convoyProfit = convoys.reduce(
    (sum, convoy) => sum + recentProfit(convoy, day, CONVOY_PROFIT_DAYS),
    0,
  )

  const income: BudgetLine[] = [
    { label: 'Рента з будинків', amount: dailyRent(estate, towns) },
    {
      label: 'Відсотки вкладу',
      amount: Math.round(depositInterest),
      note: 'за договорами, виплата в кінці терміну',
    },
    {
      label: 'Конвої',
      amount: Math.round(convoyProfit / CONVOY_PROFIT_DAYS),
      note: `у середньому за ${CONVOY_PROFIT_DAYS} днів`,
    },
    { label: 'Торгівля управителів', amount: stewardTrade, note: 'за останній день' },
  ].filter((line) => line.amount !== 0)

  const net =
    income.reduce((sum, line) => sum + line.amount, 0) -
    costs.reduce((sum, line) => sum + line.amount, 0)
  return { costs, income, net }
}

/** Ports where the player owns or keeps anything: a warehouse, a workshop, houses, land or a steward. */
export const portsWithHoldings = (estate: Estate): PortId[] =>
  PORT_IDS.filter((portId) => {
    const holding = holdingIn(estate, portId)
    return (
      warehouseLevelIn(estate, portId) > 0 ||
      workshopsOwnedIn(estate, portId).length > 0 ||
      holding.houses > 0 ||
      holding.hasManor ||
      estate.stewards?.[portId] !== undefined
    )
  })

/** The player's workshops in this port. */
export const workshopsOwnedIn = (estate: Estate, portId: PortId): WorkshopId[] =>
  estate.workshops.filter((workshopId) => WORKSHOPS[workshopId].portId === portId)
