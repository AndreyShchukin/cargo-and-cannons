import {
  BANK_PORTS,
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

type Shares = Partial<Record<BankPortId, number>>

export type Bank = {
  deposit: number
  /** Single origin, including deposits from older saves. */
  depositPort?: BankPortId
  /** Relative weights when mixed. Interest, stewards and seizures scale all shares together. */
  depositShares?: Shares
  loan?: Loan
}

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
    bank: credit(bank, portId, amount),
    player: { ...player, gold: player.gold - amount },
  }
}

/** Reconstitute each port's share of today's total, including fractional interest. */
const balances = (bank: Bank): Shares => {
  if (bank.deposit <= 0) return {}
  if (bank.depositPort) return { [bank.depositPort]: bank.deposit }
  const shares = bank.depositShares ?? {}
  const total = Object.values(shares).reduce((sum, weight) => sum + weight, 0)
  const amounts: Shares = {}
  for (const id of BANK_PORTS) {
    const weight = shares[id]
    if (weight && total > 0) amounts[id] = bank.deposit * (weight / total)
  }
  return amounts
}

const withBalances = (bank: Bank, deposit: number, amounts: Shares): Bank => {
  const { depositPort: _port, depositShares: _shares, ...rest } = bank
  const origins = BANK_PORTS.filter((id) => (amounts[id] ?? 0) > 0)
  const [only] = origins
  if (deposit <= 0 || !only) return { ...rest, deposit }
  return origins.length === 1
    ? { ...rest, deposit, depositPort: only }
    : { ...rest, deposit, depositShares: amounts }
}

const credit = (bank: Bank, portId: BankPortId, amount: number): Bank => {
  const amounts = balances(bank)
  amounts[portId] = (amounts[portId] ?? 0) + amount
  return withBalances(bank, bank.deposit + amount, amounts)
}

const rate = (from: BankPortId, to: BankPortId): number => {
  if (from === to) return 0
  return PORTS[from].region === PORTS[to].region ? BILL_OF_EXCHANGE_FEE : FAR_BILL_OF_EXCHANGE_FEE
}

/** Draw locally first, then regionally, then overseas. Round the combined bill only once. */
const draw = (bank: Bank, portId: BankPortId, amount: number) => {
  const amounts = balances(bank)
  let remaining = amount
  let fee = 0
  const origins = BANK_PORTS.filter((id) => amounts[id]).sort((a, b) => rate(a, portId) - rate(b, portId))
  for (const from of origins) {
    const balance = amounts[from] ?? 0
    const used = Math.min(remaining, balance)
    fee += used * rate(from, portId)
    remaining -= used
    if (balance - used < 1e-9) delete amounts[from]
    else amounts[from] = balance - used
    if (remaining < 1e-9) break
  }
  return { amounts, fee: Math.ceil(fee - 1e-9) || 0 }
}

export const withdrawalFee = (bank: Bank, portId: BankPortId, amount: number): number =>
  draw(bank, portId, amount).fee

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
  const { amounts, fee } = draw(bank, portId, amount)
  return {
    ok: true,
    bank: withBalances(bank, left >= 1 ? left : 0, amounts),
    player: { ...player, gold: player.gold - fee + amount },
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
