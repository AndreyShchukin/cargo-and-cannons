import { useState } from 'react'
import type { LedgerEntry } from '../../engine/ledger.ts'
import { formatAmount } from '../format.ts'
import { GAIN_TEXT, LOSS_TEXT } from '../theme.ts'
import { bookPage, bookTotals, LINES_ON_PAGE, type BookSide } from './deskView.ts'

const dayText = ({ fromDay, toDay }: LedgerEntry): string =>
  fromDay === toDay ? `день ${fromDay}` : `дні ${fromDay}–${toDay}`

/** The account book by pages: where each ducat came from and went. */
export const AccountBook = ({ ledger }: { ledger: readonly LedgerEntry[] }) => {
  const [side, setSide] = useState<BookSide>('all')
  const [wanted, setWanted] = useState(0)
  if (ledger.length === 0)
    return (
      <>
        <h4>Рахункова книга</h4>
        <p>Поки жодного запису. Тут з'являтиметься кожна купівля, продаж і плата.</p>
      </>
    )
  const { income, spent } = bookTotals(ledger)
  const { lines, page, pages } = bookPage(ledger, side, wanted)
  const marks = [
    { id: 'in', label: 'Прийшло', amount: income, tone: GAIN_TEXT },
    { id: 'out', label: 'Пішло', amount: spent, tone: LOSS_TEXT },
  ] as const
  return (
    <>
      <h4>Рахункова книга</h4>
      <div className="book-marks">
        {marks.map(({ id, label, amount, tone }) => (
          <button
            key={id}
            type="button"
            aria-pressed={side === id}
            onClick={() => {
              setSide(side === id ? 'all' : id)
              setWanted(0)
            }}
          >
            {label} <b className={tone}>{formatAmount(amount)}</b>
          </button>
        ))}
      </div>
      <ol
        key={`${side}/${page}`}
        className="book-page"
        aria-live="polite"
        // As high as a full page, so that the corners to turn it by stay in place.
        style={{ minHeight: pages > 1 ? `${LINES_ON_PAGE * 28}px` : undefined }}
      >
        {lines.map((entry, index) => (
          <li key={`${entry.fromDay}-${index}`}>
            <span className="book-day">{dayText(entry)}</span>
            <span className="book-label">{entry.label}</span>
            <b className={entry.amount > 0 ? GAIN_TEXT : LOSS_TEXT}>
              {entry.amount > 0 ? '+' : '−'}
              {formatAmount(Math.abs(entry.amount))}
            </b>
          </li>
        ))}
      </ol>
      {pages > 1 && (
        <div className="book-turn">
          <button
            type="button"
            aria-label="Новіші записи"
            disabled={page === 0}
            onClick={() => setWanted(page - 1)}
          >
            ‹
          </button>
          <span>
            сторінка {page + 1} з {pages}
          </span>
          <button
            type="button"
            aria-label="Давніші записи"
            disabled={page === pages - 1}
            onClick={() => setWanted(page + 1)}
          >
            ›
          </button>
        </div>
      )}
    </>
  )
}
