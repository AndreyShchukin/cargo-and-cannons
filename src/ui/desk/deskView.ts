import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { daysToDue, drawable, homeSavings, loanDue } from '../../engine/bank.ts'
import type { Errand } from '../../engine/errands.ts'
import type { LedgerEntry } from '../../engine/ledger.ts'
import { holdingIn } from '../../engine/realEstate.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDays } from '../format.ts'

/** What lies on the table for good; papers and passengers are named by their own ids. */
export type DeskSpot =
  | { kind: 'book' | 'scales' | 'chest' | 'bag' | 'bar' }
  | { kind: 'errand' | 'party'; id: string }

export const isSameSpot = (a: DeskSpot, b: DeskSpot): boolean =>
  a.kind === b.kind && ('id' in a ? a.id : '') === ('id' in b ? b.id : '')

/** Which side of the account book is read. */
export type BookSide = 'all' | 'in' | 'out'

export const LINES_ON_PAGE = 6

export type BookPage = { lines: LedgerEntry[]; page: number; pages: number }

/** One page of the account book, the newest lines on the first. */
export const bookPage = (
  ledger: readonly LedgerEntry[],
  side: BookSide,
  wanted: number,
): BookPage => {
  const kept = ledger
    .filter(({ amount }) => side === 'all' || (side === 'in' ? amount > 0 : amount < 0))
    .reverse()
  const pages = Math.max(1, Math.ceil(kept.length / LINES_ON_PAGE))
  const page = Math.min(Math.max(0, wanted), pages - 1)
  return { lines: kept.slice(page * LINES_ON_PAGE, (page + 1) * LINES_ON_PAGE), page, pages }
}

/** What the book adds up to on each side. */
export const bookTotals = (ledger: readonly LedgerEntry[]): { income: number; spent: number } => ({
  income: ledger.reduce((sum, { amount }) => sum + Math.max(0, amount), 0),
  spent: ledger.reduce((sum, { amount }) => sum + Math.max(0, -amount), 0),
})

/** How far the scales lean, −1 to 1: to the right when more comes in than goes out. */
export const leanOf = (costs: number, income: number): number => {
  const all = Math.abs(costs) + Math.abs(income)
  return all === 0 ? 0 : Math.max(-1, Math.min(1, (income - costs) / all))
}

const COINS_IN_COLUMN = 6

/** Columns of coins for a sum: ten times the money adds the same few coins. */
export const coinColumns = (amount: number): number[] => {
  if (amount < 1) return []
  const coins = Math.min(3 * COINS_IN_COLUMN, 1 + Math.round(Math.log10(amount) * 3))
  return Array.from({ length: Math.ceil(coins / COINS_IN_COLUMN) }, (_, column) =>
    Math.min(COINS_IN_COLUMN, coins - column * COINS_IN_COLUMN),
  )
}

export type Sum = { label: string; amount: number; note: string; isDebt?: boolean }

/** Where the captain's money is now, and how to get at it. */
export const sumsOf = (game: GameState): Sum[] => {
  const { bank, estate, player, day } = game
  const tills = PORT_IDS.flatMap((portId) => {
    const { till } = holdingIn(estate, portId)
    return till > 0 ? [{ portId, till }] : []
  })
  const owed = loanDue(bank)
  const left = daysToDue(bank, day)
  return [
    { label: 'Гаманець', amount: player.gold, note: 'Лежить на кораблі, витрачай будь-коли.' },
    { label: 'Вклад у банку', amount: drawable(bank), note: 'Забирають у банку, в порту.' },
    ...(homeSavings(bank) > 0
      ? [
          {
            label: 'Скриня на острові',
            amount: homeSavings(bank),
            note: 'Чекає в банку твого містечка.',
          },
        ]
      : []),
    ...(tills.length > 0
      ? [
          {
            label: 'Міські каси',
            amount: tills.reduce((sum, { till }) => sum + till, 0),
            note: `Рента з будинків: ${tills.map(({ portId, till }) => `${PORTS[portId].name} ${formatAmount(till)}`).join(', ')}.`,
          },
        ]
      : []),
    ...(owed > 0
      ? [
          {
            label: 'Борг банку',
            amount: owed,
            isDebt: true,
            note:
              left === undefined || left < 0
                ? 'Строк минув, прострочено.'
                : `Повернути за ${formatDays(left)}.`,
          },
        ]
      : []),
  ]
}

/** What the plate under a paper says: one word, however narrow the table. */
export const PAPER_NAMES = {
  dispatch: 'Лист',
  cargo: 'Вантаж',
  supply: 'Замовлення',
  contract: 'Підряд',
  hunt: 'Розшук',
} as const satisfies Record<Errand['kind'], string>

/** The port an errand ends in; none for a hunt, which ends at sea. */
export const errandPort = (errand: Errand): PortId | undefined => {
  switch (errand.kind) {
    case 'dispatch':
    case 'cargo':
      return errand.to
    case 'supply':
    case 'contract':
      return errand.from
    case 'hunt':
      return undefined
  }
}
