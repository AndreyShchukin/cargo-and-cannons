import {
  BILL_OF_EXCHANGE_FEE,
  FAR_BILL_OF_EXCHANGE_FEE,
  DEPOSIT_RATE_PER_YEAR,
  GRACE_DAYS,
  LOAN_DAYS,
  LOAN_RATE_PER_MONTH,
  MIN_LOAN,
  OVERDUE_RATE_PER_MONTH,
  type BankPortId,
} from '../data/bank.ts'
import { PORTS } from '../data/ports.ts'
import type { Player } from './trade.ts'

/** A loan: what is owed now, interest included, and the day it falls due. */
export type Loan = { owed: number; dueDay: number }

/**
 * The player's one account, good in every bank: money on deposit (where it
 * was last put in, for the fee) and at most one loan.
 */
export type Bank = { deposit: number; depositPort?: BankPortId; loan?: Loan }

export const createBank = (): Bank => ({ deposit: 0 })

export type BankError =
  | 'invalid-amount'
  | 'not-enough-gold'
  | 'not-enough-deposit'
  | 'loan-open'
  | 'over-limit'
  | 'too-small'
  | 'no-loan'

export type BankResult = { ok: true; bank: Bank; player: Player } | { ok: false; error: BankError }

const isAmount = (amount: number): boolean => Number.isInteger(amount) && amount > 0

/** One day of interest: the deposit grows a little, the loan grows faster, faster still when late. */
export const accrueInterest = (bank: Bank, day: number): Bank => {
  const deposit = bank.deposit * (1 + DEPOSIT_RATE_PER_YEAR / 365)
  if (!bank.loan) return { ...bank, deposit }
  const rate = day > bank.loan.dueDay ? OVERDUE_RATE_PER_MONTH : LOAN_RATE_PER_MONTH
  return { ...bank, deposit, loan: { ...bank.loan, owed: bank.loan.owed * (1 + rate / 30) } }
}

/** Whole ducats on deposit that can be drawn. */
export const drawable = (bank: Bank): number => Math.floor(bank.deposit + 1e-9)

/** The loan rounded up to whole ducats, as the clerk would write it. */
export const loanDue = (bank: Bank): number => (bank.loan ? Math.ceil(bank.loan.owed - 1e-9) : 0)

export const putIn = (
  bank: Bank,
  player: Player,
  portId: BankPortId,
  amount: number,
): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  if (amount > player.gold) return { ok: false, error: 'not-enough-gold' }
  return {
    ok: true,
    bank: { ...bank, deposit: bank.deposit + amount, depositPort: portId },
    player: { ...player, gold: player.gold - amount },
  }
}

/**
 * The share a bill of exchange costs here: nothing in the town the money was
 * put in, more across the ocean than within one region.
 */
export const withdrawalRate = (bank: Bank, portId: BankPortId): number => {
  const from = bank.depositPort
  if (!from || from === portId) return 0
  return PORTS[from].region === PORTS[portId].region ? BILL_OF_EXCHANGE_FEE : FAR_BILL_OF_EXCHANGE_FEE
}

/** The fee for drawing `amount` here. */
export const withdrawalFee = (bank: Bank, portId: BankPortId, amount: number): number =>
  Math.ceil(amount * withdrawalRate(bank, portId))

/** Draws `amount` from the deposit; in another town the fee comes out of what is handed over. */
export const takeOut = (
  bank: Bank,
  player: Player,
  portId: BankPortId,
  amount: number,
): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  if (amount > drawable(bank)) return { ok: false, error: 'not-enough-deposit' }
  const left = Math.max(0, bank.deposit - amount)
  const { depositPort: _gone, ...rest } = bank
  return {
    ok: true,
    bank: left >= 1 ? { ...bank, deposit: left } : { ...rest, deposit: 0 },
    player: { ...player, gold: player.gold - withdrawalFee(bank, portId, amount) + amount },
  }
}

/** Borrows `amount` up to `limit`, to be repaid within LOAN_DAYS. */
export const borrow = (
  bank: Bank,
  player: Player,
  amount: number,
  limit: number,
  day: number,
): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  if (bank.loan) return { ok: false, error: 'loan-open' }
  if (amount < MIN_LOAN) return { ok: false, error: 'too-small' }
  if (amount > limit) return { ok: false, error: 'over-limit' }
  return {
    ok: true,
    bank: { ...bank, loan: { owed: amount, dueDay: day + LOAN_DAYS } },
    player: { ...player, gold: player.gold + amount },
  }
}

/** Pays back part or all of the loan; paying more than is owed pays just what is owed. */
export const repay = (bank: Bank, player: Player, amount: number): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  const { loan, ...rest } = bank
  if (!loan) return { ok: false, error: 'no-loan' }
  const paid = Math.min(amount, loanDue(bank))
  if (paid > player.gold) return { ok: false, error: 'not-enough-gold' }
  const owed = loan.owed - paid
  return {
    ok: true,
    bank: owed > 1e-6 ? { ...rest, loan: { ...loan, owed } } : rest,
    player: { ...player, gold: player.gold - paid },
  }
}

/** Days until the loan falls due; negative once it is late. */
export const daysToDue = (bank: Bank, day: number): number | undefined =>
  bank.loan ? bank.loan.dueDay - day : undefined

/** The bank's patience is gone: its men seize what they can. */
export const isInDefault = (bank: Bank, day: number): boolean =>
  bank.loan !== undefined && day > bank.loan.dueDay + GRACE_DAYS
