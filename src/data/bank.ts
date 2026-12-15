import type { PortId } from './ports.ts'

/**
 * The great money towns of 1600 keep a bank: Genoa's Casa di San Giorgio,
 * the Antwerp and London bourses, Venice's Banco di Rialto (1587), and the
 * merchant bankers of Lisbon, Seville, Amsterdam and Gdańsk; across the
 * ocean, the royal treasury at Havana where the silver fleets gathered, and
 * Goa's, the purse of Portuguese India.
 */
export const BANKS = {
  lisbon: { name: 'Дім банкірів Лісабона' },
  antwerp: { name: 'Антверпенська біржа' },
  genoa: { name: 'Банк Святого Георгія' },
  gdansk: { name: 'Гданська контора' },
  amsterdam: { name: 'Амстердамський обмінний банк' },
  london: { name: 'Лондонська біржа' },
  seville: { name: 'Севільські банкіри' },
  venice: { name: 'Банк Ріальто' },
  havana: { name: 'Гаванська скарбниця' },
  goa: { name: 'Скарбниця Гоа' },
} as const satisfies Partial<Record<PortId, { name: string }>>

export type BankPortId = keyof typeof BANKS

export const BANK_PORTS = Object.keys(BANKS) as BankPortId[]

export const hasBank = (portId: PortId): portId is BankPortId => portId in BANKS

/** A deposit grows by this share in a year of days at sea, compounded daily. */
export const DEPOSIT_RATE_PER_YEAR = 0.06

/** A loan grows by this share every 30 days while it is on time... */
export const LOAN_RATE_PER_MONTH = 0.01

/** ...and by this much once it is overdue. */
export const OVERDUE_RATE_PER_MONTH = 0.03

/** Days a loan runs before it must be repaid. */
export const LOAN_DAYS = 90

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
