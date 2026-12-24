import { CURRENCY_FORMS } from '../data/player.ts'

const pluralRules = new Intl.PluralRules('uk-UA')

/** «1 дукат», «3 дукати», «25 дукатів». */
export const currencyName = (value: number): string =>
  CURRENCY_FORMS[pluralRules.select(Math.abs(Math.round(value)))]

const amountFormat = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 })
const priceFormat = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 })
const ratioFormat = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 3 })
const percentFormat = new Intl.NumberFormat('uk-UA', {
  style: 'percent',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
})
const signedFormat = new Intl.NumberFormat('uk-UA', {
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
})

export const formatAmount = (value: number): string => amountFormat.format(value)

export const formatPrice = (value: number): string => priceFormat.format(value)

/** «2», «1,8», «0,05»: how much goes into one unit of something. */
export const formatRatio = (value: number): string => ratioFormat.format(value)

export const formatDucats = (value: number): string =>
  `${amountFormat.format(value)} ${currencyName(value)}`

export const formatSignedDucats = (value: number): string =>
  `${signedFormat.format(value)} ${currencyName(value)}`

export const formatPercent = (ratio: number): string => percentFormat.format(ratio)

const DAY_FORMS = {
  one: 'день',
  few: 'дні',
  many: 'днів',
  other: 'дня',
  zero: 'днів',
  two: 'дні',
} as const satisfies Record<Intl.LDMLPluralRule, string>

/** «1 день», «3 дні», «12 днів». */
export const formatDays = (value: number): string =>
  `${amountFormat.format(value)} ${DAY_FORMS[pluralRules.select(value)]}`

const PEOPLE_FORMS = {
  one: 'особа',
  few: 'особи',
  many: 'осіб',
  other: 'особи',
  zero: 'осіб',
  two: 'особи',
} as const satisfies Record<Intl.LDMLPluralRule, string>

/** «1 особа», «3 особи», «7 осіб». */
export const formatPeople = (value: number): string =>
  `${amountFormat.format(value)} ${PEOPLE_FORMS[pluralRules.select(value)]}`

const HUMAN_FORMS = {
  one: 'людина',
  few: 'людини',
  many: 'людей',
  other: 'людини',
  zero: 'людей',
  two: 'людини',
} as const

/** «людина», «людини», «людей»: the word alone, to stand by its number. */
export const humanName = (value: number): string => HUMAN_FORMS[pluralRules.select(value)]

const SAILOR_FORMS = {
  one: 'матрос',
  few: 'матроси',
  many: 'матросів',
  other: 'матроса',
  zero: 'матросів',
  two: 'матроси',
} as const satisfies Record<Intl.LDMLPluralRule, string>

/** «1 матрос», «3 матроси», «12 матросів». */
export const formatSailors = (value: number): string =>
  `${amountFormat.format(value)} ${SAILOR_FORMS[pluralRules.select(value)]}`
