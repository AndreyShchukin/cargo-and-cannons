import { BANKS } from '../data/bank.ts'
import { PORTS } from '../data/ports.ts'
import type { BankDay } from '../engine/bank.ts'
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
