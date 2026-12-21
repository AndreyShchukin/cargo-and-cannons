import { MIN_DEPOSIT, MIN_LOAN } from '../../data/bank.ts'
import type { ContractKind } from '../../engine/bank.ts'
import { formatDucats } from '../format.ts'

/** What a sum grows to by the end of its term: simple interest on a deposit, daily on a loan. */
export const returnedOf = (
  kind: ContractKind,
  amount: number,
  rate: number,
  days: number,
): number =>
  kind === 'deposit'
    ? Math.round(amount * (1 + (rate * days) / 365))
    : Math.round(amount * (1 + rate / 365) ** days)

export type Blocking = {
  kind: ContractKind
  amount: number
  most: number
  purse: number
  limit: number
  isShut: boolean
  isFull: boolean
}

/** Why the seal cannot be pressed yet, if it cannot. */
export const blockerOf = ({
  kind,
  amount,
  purse,
  limit,
  isShut,
  isFull,
}: Blocking): string | undefined => {
  if (isFull) return 'Більше договорів зараз не можна: дочекайся кінця одного з них.'
  if (kind === 'deposit') {
    if (isShut) return 'Банк оголосив мораторій і цього сезону вкладів не приймає.'
    if (amount < MIN_DEPOSIT)
      return `Набери суму: банк пише вклади від ${formatDucats(MIN_DEPOSIT)}.`
    if (amount > purse) return 'У гаманці немає стільки.'
    return undefined
  }
  if (limit < MIN_LOAN)
    return `Майна замало: банк позичає від ${formatDucats(MIN_LOAN)}, а борг не більший за половину майна.`
  if (amount < MIN_LOAN) return `Набери суму: банк позичає від ${formatDucats(MIN_LOAN)}.`
  if (amount > limit) return `Стільки не позичать: найбільше ${formatDucats(limit)}.`
  return undefined
}
