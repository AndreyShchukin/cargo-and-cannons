import type { AchievementId } from '../data/achievements.ts'
import { LOAN_KEPT_DAYS } from '../data/achievements.ts'
import type { GoodId } from '../data/goods.ts'
import type { ShipTypeId } from '../data/ships.ts'
import type { Bank } from './bank.ts'

/**
 * What the captain has done that nothing else in the game remembers, and which
 * achievements it has brought. Kept from the update on: an older save starts
 * with empty counts.
 */
export type Deeds = {
  /** Ducats gained by trade in all; losses are not taken off. */
  profit: number
  /** The most gained by one sale. */
  bestSale: number
  /** Every good ever bought or sold on a market. */
  goods: readonly GoodId[]
  /** Times a great hold left port with no room to spare. */
  fullHolds: number
  /** Great contracts fulfilled. */
  contracts: number
  fairWinds: number
  /** Nautical miles under sail. */
  miles: number
  /** Deposits that lay to the end of their term. */
  deposits: number
  /** Loans repaid in full and in time. */
  loans: number
  /** Every type of ship the captain has commanded, the hoy he began with aside. */
  ships: readonly ShipTypeId[]
  /** The day each achievement was earned. */
  earned: Partial<Record<AchievementId, number>>
  /** Achievements whose reward has been taken. */
  claimed: readonly AchievementId[]
}

export const NO_DEEDS: Deeds = {
  profit: 0,
  bestSale: 0,
  goods: [],
  fullHolds: 0,
  contracts: 0,
  fairWinds: 0,
  miles: 0,
  deposits: 0,
  loans: 0,
  ships: [],
  earned: {},
  claimed: [],
}

type Counter = 'fullHolds' | 'contracts' | 'fairWinds' | 'miles' | 'deposits' | 'loans'

/** Adds to one of the counts. */
export const tallied = (deeds: Deeds = NO_DEEDS, counter: Counter, by = 1): Deeds => ({
  ...deeds,
  [counter]: deeds[counter] + by,
})

/** Puts `item` on a list of different things, once. */
export const noted = <T>(list: readonly T[], item: T): readonly T[] =>
  list.includes(item) ? list : [...list, item]

export const noteBought = (deeds: Deeds = NO_DEEDS, goodId: GoodId): Deeds => ({
  ...deeds,
  goods: noted(deeds.goods, goodId),
})

export const noteSold = (deeds: Deeds = NO_DEEDS, goodId: GoodId, profit: number): Deeds => ({
  ...deeds,
  goods: noted(deeds.goods, goodId),
  profit: deeds.profit + Math.max(0, profit),
  bestSale: Math.max(deeds.bestSale, profit),
})

/** Loans in `before` that are paid off in `after`, in time and not on the spot. */
export const loansSettled = (before: Bank, after: Bank, day: number): number =>
  before.contracts.filter(
    ({ kind, id, signed, ends }) =>
      kind === 'loan' &&
      day <= ends &&
      day - signed >= LOAN_KEPT_DAYS &&
      !after.contracts.some((contract) => contract.id === id),
  ).length
