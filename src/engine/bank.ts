import {
  BANK_PORTS,
  BANKS,
  BASE_CONTRACTS,
  BILL_OF_EXCHANGE_FEE,
  DEPOSIT_TERMS,
  EARLY_REPAY_FEE,
  ENEMY_RATE,
  FAR_BILL_OF_EXCHANGE_FEE,
  FRIEND_RATE,
  GRACE_DAYS,
  LATE_DEPOSIT_CUT,
  LATE_LOAN_MARKUP,
  LATE_MEMORY_DAYS,
  LEVELS_PER_CONTRACT,
  LOAN_TERMS,
  MIN_DEPOSIT,
  MIN_DEPOSIT_RATE,
  MIN_LOAN,
  MIN_LOAN_RATE,
  OVERDUE_RATE_PER_YEAR,
  SEASON_DAYS,
  SEASON_SWING,
  TITLE_LOAN_DISCOUNT,
  type BankPortId,
  type BankSpec,
} from '../data/bank.ts'
import { HOME_BANK_RATE } from '../data/freePort.ts'
import { PORTS } from '../data/ports.ts'
import { USURER_PER_RANK } from './career.ts'
import { FRIENDLY_FROM, HOSTILE_BELOW } from './reputation.ts'
import type { Player } from './trade.ts'

export type ContractKind = 'deposit' | 'loan'

/** What every contract written in a bank's book has. */
type Written = {
  id: number
  port: BankPortId
  /** The sum put in or lent. */
  principal: number
  /** Share a year, fixed on the day of signing. */
  rate: number
  signed: number
  /** The day the term ends: a deposit can be had, a loan must be repaid. */
  ends: number
}

/** Money locked away until its term ends, then paid out with simple interest. */
export type DepositContract = Written & { kind: 'deposit' }

/** Money lent: what is owed grows daily, faster once the term is past. */
export type LoanContract = Written & { kind: 'loan'; owed: number }

export type Contract = DepositContract | LoanContract

type Shares = Partial<Record<BankPortId, number>>

export type Bank = {
  /** Money kept safe at no interest, drawable any day. */
  deposit: number
  /** Single origin, including deposits from older saves. */
  depositPort?: BankPortId
  /** Relative weights when mixed. Stewards and seizures scale all shares together. */
  depositShares?: Shares
  contracts: readonly Contract[]
  /** The id the next contract gets. */
  nextId: number
  /** The day the player last learnt each bank's rates. */
  seen: Partial<Record<BankPortId, number>>
  /** Until this day every bank remembers a late loan. */
  lateUntil?: number
  /** Money in the bank of the free town on the island: it grows daily and is drawn only there. */
  home?: number
}

export const createBank = (): Bank => ({ deposit: 0, contracts: [], nextId: 1, seen: {} })

export type BankError =
  | 'invalid-amount'
  | 'not-enough-gold'
  | 'not-enough-deposit'
  | 'over-limit'
  | 'too-small'
  | 'too-many'
  | 'moratorium'
  | 'bad-term'
  | 'no-loan'

export type BankResult = { ok: true; bank: Bank; player: Player } | { ok: false; error: BankError }

const isAmount = (amount: number): boolean => Number.isInteger(amount) && amount > 0

export const seasonOf = (day: number): number => Math.floor(day / SEASON_DAYS)

/** The first day of the next season, when every bank writes new rates. */
export const nextSeasonDay = (day: number): number => (seasonOf(day) + 1) * SEASON_DAYS

/** A fixed draw in [0, 1) for a bank and season: the same in every game. */
const seasonDraw = (port: BankPortId, season: number, salt: number): number => {
  let hash = (BANK_PORTS.indexOf(port) + 1) * 374761393 + season * 668265263 + salt * 2246822519
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  hash ^= hash >>> 16
  return (hash >>> 0) / 4294967296
}

/** This season's ordinary rates at a bank, before anything personal. */
export const seasonRates = (port: BankPortId, day: number) => {
  const season = seasonOf(day)
  const spec: BankSpec = BANKS[port]
  const swing = 1 + SEASON_SWING * (2 * seasonDraw(port, season, 1) - 1)
  return {
    deposit: spec.deposit * swing,
    loan: spec.loan * swing,
    isMoratorium: seasonDraw(port, season, 2) < (spec.moratorium ?? 0),
  }
}

/** What the bank knows of the captain who walks in. */
export type Customer = {
  /** Standing with the crown the bank's town belongs to. */
  standing: number
  level: number
  /** Ranks of «Лихвар»: each adds a third to what deposits earn. */
  usurer: number
}

export const DEPOSIT_DAYS = DEPOSIT_TERMS.map((term) => term.days)
export const LOAN_DAYS = LOAN_TERMS.map((term) => term.days)

const termFactor = (kind: ContractKind, days: number): number | undefined =>
  (kind === 'deposit' ? DEPOSIT_TERMS : LOAN_TERMS).find((term) => term.days === days)?.factor

/**
 * The rate a bank offers this captain today for a contract of so many days:
 * the season's rate, longer terms paying (or costing) a little more, a friend
 * of the crown better treated, a late payer remembered everywhere.
 */
export const offeredRate = (
  bank: Bank,
  customer: Customer,
  kind: ContractKind,
  port: BankPortId,
  days: number,
  day: number,
): number => {
  const factor = termFactor(kind, days) ?? 1
  const season = seasonRates(port, day)
  const isFriend = customer.standing >= FRIENDLY_FROM
  const isEnemy = customer.standing < HOSTILE_BELOW
  const isRemembered = (bank.lateUntil ?? -1) >= day
  if (kind === 'deposit') {
    const rate =
      season.deposit * factor +
      (isFriend ? FRIEND_RATE / 2 : 0) -
      (isEnemy ? ENEMY_RATE / 3 : 0) -
      (isRemembered ? LATE_DEPOSIT_CUT : 0)
    return Math.max(MIN_DEPOSIT_RATE, rate) * (1 + customer.usurer * USURER_PER_RANK)
  }
  const titles = Math.floor(customer.level / 10)
  const rate =
    season.loan * factor -
    (isFriend ? FRIEND_RATE : 0) +
    (isEnemy ? ENEMY_RATE : 0) +
    (isRemembered ? LATE_LOAN_MARKUP : 0) -
    titles * TITLE_LOAN_DISCOUNT
  return Math.max(MIN_LOAN_RATE, rate)
}

/** How many contracts a captain may keep open at once in all banks. */
export const contractsAllowed = (level: number): number =>
  BASE_CONTRACTS + Math.floor(level / LEVELS_PER_CONTRACT)

/** What a deposit contract pays out when its term ends. */
export const payoutOf = (contract: DepositContract): number =>
  Math.round(contract.principal * (1 + (contract.rate * (contract.ends - contract.signed)) / 365))

export const loansOf = (bank: Bank): LoanContract[] =>
  bank.contracts.filter((contract): contract is LoanContract => contract.kind === 'loan')

export const depositsOf = (bank: Bank): DepositContract[] =>
  bank.contracts.filter((contract): contract is DepositContract => contract.kind === 'deposit')

/** Money locked in deposit contracts, as it was put in. */
export const lockedIn = (bank: Bank): number =>
  depositsOf(bank).reduce((sum, contract) => sum + contract.principal, 0)

/** A loan rounded up to whole ducats, as the clerk would write it. */
export const owedOn = (loan: LoanContract): number => Math.ceil(loan.owed - 1e-9)

/** What paying a sum off a loan costs today: before the term, a small fee on top. */
export const repaymentCost = (loan: LoanContract, amount: number, day: number): number =>
  day < loan.ends ? amount + Math.ceil(amount * EARLY_REPAY_FEE - 1e-9) : amount

export type Matured = { contract: DepositContract; paid: number; isLate: boolean }

export type BankDay = {
  bank: Bank
  /** Deposit contracts paid out today into safekeeping at their bank. */
  matured: Matured[]
  /** Deposit contracts whose term ended today while their bank is not paying. */
  held: DepositContract[]
  /** Loans that went past their term today. */
  overdue: LoanContract[]
}

/**
 * One day in every bank: loans grow, faster once late; a deposit whose term
 * is over is paid into safekeeping at its bank, unless that bank has stopped
 * paying this season, and then it waits for the next.
 */
export const advanceBank = (bank: Bank, day: number): BankDay => {
  const matured: Matured[] = []
  const held: DepositContract[] = []
  const overdue: LoanContract[] = []
  let safe: Bank = bank
  const kept: Contract[] = []
  for (const contract of bank.contracts) {
    if (contract.kind === 'loan') {
      const isLate = day > contract.ends
      if (day === contract.ends + 1) overdue.push(contract)
      const rate = isLate ? OVERDUE_RATE_PER_YEAR : contract.rate
      kept.push({ ...contract, owed: contract.owed * (1 + rate / 365) })
      continue
    }
    if (day < contract.ends) {
      kept.push(contract)
      continue
    }
    if (seasonRates(contract.port, day).isMoratorium) {
      if (day === contract.ends) held.push(contract)
      kept.push(contract)
      continue
    }
    const paid = payoutOf(contract)
    safe = credit(safe, contract.port, paid)
    matured.push({ contract, paid, isLate: day > contract.ends })
  }
  return {
    bank: {
      ...safe,
      ...(bank.home !== undefined && { home: bank.home * (1 + HOME_BANK_RATE / 365) }),
      contracts: kept,
      ...(overdue.length > 0 && { lateUntil: day + LATE_MEMORY_DAYS }),
    },
    matured,
    held,
    overdue,
  }
}

/** The player has learnt a bank's rates today, by walking in or by tavern talk. */
export const noteRates = (bank: Bank, ports: readonly BankPortId[], day: number): Bank => ({
  ...bank,
  seen: { ...bank.seen, ...Object.fromEntries(ports.map((port) => [port, day])) },
})

const signed = (bank: Bank, contract: Contract): Bank => ({
  ...bank,
  contracts: [...bank.contracts, contract],
  nextId: bank.nextId + 1,
})

/** Locks money from the purse in a deposit contract at this bank. */
export const signDeposit = (
  bank: Bank,
  player: Player,
  customer: Customer,
  port: BankPortId,
  amount: number,
  days: number,
  day: number,
): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  if (!termFactor('deposit', days)) return { ok: false, error: 'bad-term' }
  if (amount < MIN_DEPOSIT) return { ok: false, error: 'too-small' }
  if (amount > player.gold) return { ok: false, error: 'not-enough-gold' }
  if (bank.contracts.length >= contractsAllowed(customer.level))
    return { ok: false, error: 'too-many' }
  if (seasonRates(port, day).isMoratorium) return { ok: false, error: 'moratorium' }
  const rate = offeredRate(bank, customer, 'deposit', port, days, day)
  const contract: DepositContract = {
    id: bank.nextId,
    kind: 'deposit',
    port,
    principal: amount,
    rate,
    signed: day,
    ends: day + days,
  }
  return {
    ok: true,
    bank: signed(bank, contract),
    player: { ...player, gold: player.gold - amount },
  }
}

/** Borrows from this bank, up to `limit`, to be repaid by the end of the term. */
export const signLoan = (
  bank: Bank,
  player: Player,
  customer: Customer,
  port: BankPortId,
  amount: number,
  days: number,
  day: number,
  limit: number,
): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  if (!termFactor('loan', days)) return { ok: false, error: 'bad-term' }
  if (amount < MIN_LOAN) return { ok: false, error: 'too-small' }
  if (amount > limit) return { ok: false, error: 'over-limit' }
  if (bank.contracts.length >= contractsAllowed(customer.level))
    return { ok: false, error: 'too-many' }
  const rate = offeredRate(bank, customer, 'loan', port, days, day)
  const contract: LoanContract = {
    id: bank.nextId,
    kind: 'loan',
    port,
    principal: amount,
    rate,
    signed: day,
    ends: day + days,
    owed: amount,
  }
  return {
    ok: true,
    bank: signed(bank, contract),
    player: { ...player, gold: player.gold + amount },
  }
}

/**
 * Pays part or all of a loan in any bank. Paying more than is owed pays just
 * what is owed; before the term every ducat paid costs a small fee on top.
 */
export const repay = (
  bank: Bank,
  player: Player,
  id: number,
  amount: number,
  day: number,
): BankResult => {
  if (!isAmount(amount)) return { ok: false, error: 'invalid-amount' }
  const loan = loansOf(bank).find((contract) => contract.id === id)
  if (!loan) return { ok: false, error: 'no-loan' }
  const paid = Math.min(amount, owedOn(loan))
  const cost = repaymentCost(loan, paid, day)
  if (cost > player.gold) return { ok: false, error: 'not-enough-gold' }
  const owed = loan.owed - paid
  const contracts =
    owed > 1e-6
      ? bank.contracts.map((contract) => (contract.id === id ? { ...loan, owed } : contract))
      : bank.contracts.filter((contract) => contract.id !== id)
  return { ok: true, bank: { ...bank, contracts }, player: { ...player, gold: player.gold - cost } }
}

/** Every loan, rounded up as the clerk writes it. */
export const loanDue = (bank: Bank): number =>
  loansOf(bank).reduce((sum, loan) => sum + owedOn(loan), 0)

/** Days until the nearest loan falls due; negative once one is late. */
export const daysToDue = (bank: Bank, day: number): number | undefined => {
  const loans = loansOf(bank)
  return loans.length > 0 ? Math.min(...loans.map((loan) => loan.ends - day)) : undefined
}

/** Loans so long overdue that the bank's men are coming for them. */
export const defaultedLoans = (bank: Bank, day: number): LoanContract[] =>
  loansOf(bank).filter((loan) => day > loan.ends + GRACE_DAYS)

/** The bank's patience is gone: its men seize what they can. */
export const isInDefault = (bank: Bank, day: number): boolean =>
  defaultedLoans(bank, day).length > 0

/** Whole ducats on deposit that can be drawn. */
export const drawable = (bank: Bank): number => Math.floor(bank.deposit + 1e-9)

/** Whole ducats in the island's own bank. */
export const homeSavings = ({ home = 0 }: Bank): number => Math.floor(home + 1e-9)

/** Puts money in the island's bank, or draws it: no term, no fee, and it always pays. */
export const moveHome = (bank: Bank, player: Player, amount: number): BankResult => {
  if (!Number.isInteger(amount) || amount === 0) return { ok: false, error: 'invalid-amount' }
  if (amount > player.gold) return { ok: false, error: 'not-enough-gold' }
  if (-amount > homeSavings(bank)) return { ok: false, error: 'not-enough-deposit' }
  const left = (bank.home ?? 0) + amount
  const { home: _before, ...rest } = bank
  return {
    ok: true,
    // Less than a ducat is not worth a page in the book.
    bank: left >= 1 ? { ...rest, home: left } : rest,
    player: { ...player, gold: player.gold - amount },
  }
}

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
  const origins = BANK_PORTS.filter((id) => amounts[id]).sort(
    (a, b) => rate(a, portId) - rate(b, portId),
  )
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
