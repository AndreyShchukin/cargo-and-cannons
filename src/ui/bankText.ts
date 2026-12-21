import {
  BANKS,
  ENEMY_RATE,
  FRIEND_RATE,
  LATE_LOAN_MARKUP,
  TITLE_LOAN_DISCOUNT,
  type BankPortId,
} from '../data/bank.ts'
import { PORTS } from '../data/ports.ts'
import { seasonRates, type Bank, type BankDay, type Customer } from '../engine/bank.ts'
import { FRIENDLY_FROM, HOSTILE_BELOW } from '../engine/reputation.ts'
import { formatDucats } from './format.ts'
import type { Notice } from './useGame.ts'

/** «6,5%» a year, one decimal, as the clerk chalks it on the board. */
export const formatRate = (rate: number): string => {
  const tenths = Math.round(rate * 1000) / 10
  return `${Number.isInteger(tenths) ? tenths : tenths.toFixed(1).replace('.', ',')}%`
}

const bankName = (port: keyof typeof BANKS): string => `${BANKS[port].name} (${PORTS[port].name})`

/** A word on the day's banking: contracts paid out, held back by a moratorium, gone late. */
export const bankingNotice = (banking: Omit<BankDay, 'bank'>): Notice | undefined => {
  const [late] = banking.overdue
  if (late)
    return {
      tone: 'loss',
      text: `Строк позики в банку «${bankName(late.port)}» минув! Борг тепер росте втричі швидше, а всі банки запам'ятали запізнення.`,
    }
  const [held] = banking.held
  if (held)
    return {
      tone: 'loss',
      text: `${bankName(held.port)} оголосив мораторій: вклад ${formatDucats(held.principal)} виплатять лише в новому сезоні.`,
    }
  if (banking.matured.length === 0) return undefined
  const paid = banking.matured.map(
    ({ contract, paid }) => `${formatDucats(paid)} у ${PORTS[contract.port].name}`,
  )
  return {
    tone: 'profit',
    text: `Договір вкладу дозрів: ${paid.join(', ')}. Гроші лежать на зберіганні в банку.`,
  }
}

/** Why this captain's rates at this bank are what they are, as short notes for the board. */
export const rateReasons = (
  bank: Bank,
  customer: Customer,
  port: BankPortId,
  day: number,
): string[] => {
  const season = seasonRates(port, day).loan / BANKS[port].loan - 1
  const titles = Math.floor(customer.level / 10)
  return [
    Math.abs(season) >= 0.01
      ? `сезон: ${season > 0 ? '+' : '−'}${Math.round(Math.abs(season) * 100)}% від звичайних`
      : 'сезон: звичайні ставки',
    ...(titles > 0 ? [`звання: −${formatRate(titles * TITLE_LOAN_DISCOUNT)} на позику`] : []),
    customer.standing >= FRIENDLY_FROM
      ? `друг корони: −${formatRate(FRIEND_RATE)} на позику, +${formatRate(FRIEND_RATE / 2)} на вклад`
      : customer.standing < HOSTILE_BELOW
        ? `ворог корони: +${formatRate(ENEMY_RATE)} на позику`
        : 'репутація: нейтральна',
    ...(customer.usurer > 0 ? [`«Лихвар» ${customer.usurer}: вклад +${customer.usurer}/3`] : []),
    ...((bank.lateUntil ?? -1) >= day
      ? [
          `запізнення пам'ятають до дня ${bank.lateUntil}: +${formatRate(LATE_LOAN_MARKUP)} на позику`,
        ]
      : []),
  ]
}
