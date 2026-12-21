import type { PortId } from './ports.ts'

/**
 * The great money towns of 1600 keep a bank: Genoa's Casa di San Giorgio,
 * the Antwerp and London bourses, Venice's Banco di Rialto (1587), and the
 * merchant bankers of Lisbon, Seville, Amsterdam and Gdańsk; across the
 * ocean, the royal treasury at Havana where the silver fleets gathered, and
 * Goa's, the purse of Portuguese India.
 */
export const BANKS = {
  lisbon: { name: 'Дім банкірів Лісабона', deposit: 0.055, loan: 0.14 },
  antwerp: { name: 'Антверпенська біржа', deposit: 0.05, loan: 0.12 },
  genoa: { name: 'Банк Святого Георгія', deposit: 0.055, loan: 0.1, moratorium: 0.06 },
  gdansk: { name: 'Гданська контора', deposit: 0.05, loan: 0.15 },
  amsterdam: { name: 'Амстердамський обмінний банк', deposit: 0.035, loan: 0.11 },
  london: { name: 'Лондонська біржа', deposit: 0.055, loan: 0.13 },
  seville: { name: 'Севільські банкіри', deposit: 0.065, loan: 0.16, moratorium: 0.08 },
  venice: { name: 'Банк Ріальто', deposit: 0.035, loan: 0.11 },
  havana: { name: 'Гаванська скарбниця', deposit: 0.075, loan: 0.19, moratorium: 0.1 },
  goa: { name: 'Скарбниця Гоа', deposit: 0.075, loan: 0.18, moratorium: 0.08 },
} as const satisfies Partial<Record<PortId, BankSpec>>

/**
 * A bank's character: what it pays a year on a deposit contract and asks a
 * year on a loan in an ordinary season, and how likely it is in any season to
 * stop paying out for a while, as the Spanish crown's bankruptcies of 1596
 * and 1607 made Seville's and Genoa's bankers do.
 */
export type BankSpec = {
  name: string
  deposit: number
  loan: number
  moratorium?: number
}

export type BankPortId = keyof typeof BANKS

export const BANK_PORTS = Object.keys(BANKS) as BankPortId[]

export const hasBank = (portId: PortId): portId is BankPortId => portId in BANKS

/** Rates are set anew every season; a contract keeps the rate of the day it was signed. */
export const SEASON_DAYS = 90

/** How far a season's rates stray from the bank's own, either way. */
export const SEASON_SWING = 0.2

/** Terms of a deposit contract in days; longer ones pay a little more a year. */
export const DEPOSIT_TERMS = [
  { days: 90, factor: 1 },
  { days: 180, factor: 1.1 },
  { days: 365, factor: 1.2 },
] as const

/** Terms of a loan contract in days; longer ones cost a little more a year. */
export const LOAN_TERMS = [
  { days: 60, factor: 1 },
  { days: 120, factor: 1.05 },
  { days: 240, factor: 1.1 },
] as const

/** What an overdue loan grows by in a year. */
export const OVERDUE_RATE_PER_YEAR = 0.36

/** Paying a loan off before its term costs this share of the sum borrowed. */
export const EARLY_REPAY_FEE = 0.02

/** After a late loan anywhere, every bank asks this much more a year... */
export const LATE_LOAN_MARKUP = 0.04

/** ...and pays this much less on deposits... */
export const LATE_DEPOSIT_CUT = 0.01

/** ...for this many days. */
export const LATE_MEMORY_DAYS = 180

/** A friend of the bank's crown borrows cheaper and earns more; an enemy the other way. */
export const FRIEND_RATE = 0.01
export const ENEMY_RATE = 0.03

/** Every title (each 10 levels) takes this much off a loan's yearly rate. */
export const TITLE_LOAN_DISCOUNT = 0.005

/** The lowest rates any bank writes. */
export const MIN_LOAN_RATE = 0.04
export const MIN_DEPOSIT_RATE = 0.01

/** Contracts open at once in all banks: this many, and one more every 20 levels. */
export const BASE_CONTRACTS = 3
export const LEVELS_PER_CONTRACT = 20

/** Smallest deposit contract worth writing up. */
export const MIN_DEPOSIT = 100

/** Days after the due date before the bank's men come to collect. */
export const GRACE_DAYS = 20

/** The bank reminds the player this many days before the due date. */
export const WARN_DAYS = 10

/** The bank lends at most this share of what the player owns. */
export const LOAN_SHARE = 0.5

/** Smallest loan worth writing up. */
export const MIN_LOAN = 100

/** Taking money out in another town than it was put in costs a bill of exchange. */
export const BILL_OF_EXCHANGE_FEE = 0.01

/** A bill drawn across the ocean, in another region of the world, costs more. */
export const FAR_BILL_OF_EXCHANGE_FEE = 0.03

/** What seized goods, workshops and ships fetch at the bank's auction, as a share of their worth. */
export const AUCTION_SHARE = 0.5
