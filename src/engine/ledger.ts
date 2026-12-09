/** One line of the purse's account book: what money came in or went out, and when. */
export type LedgerEntry = {
  fromDay: number
  toDay: number
  label: string
  /** Ducats in (positive) or out (negative). */
  amount: number
}

/** Lines the book keeps; older ones drop off the top. */
export const LEDGER_SIZE = 100

/**
 * Writes a sum into the book. The same kind of money on the next line, day
 * after day or click after click, joins the line above instead of a new one.
 */
export const record = (
  ledger: readonly LedgerEntry[],
  day: number,
  label: string,
  amount: number,
): readonly LedgerEntry[] => {
  const sum = Math.round(amount)
  if (sum === 0) return ledger
  const last = ledger.at(-1)
  if (
    last &&
    last.label === label &&
    last.toDay >= day - 1 &&
    Math.sign(last.amount) === Math.sign(sum)
  )
    return [...ledger.slice(0, -1), { ...last, toDay: day, amount: last.amount + sum }]
  return [...ledger, { fromDay: day, toDay: day, label, amount: sum }].slice(-LEDGER_SIZE)
}
