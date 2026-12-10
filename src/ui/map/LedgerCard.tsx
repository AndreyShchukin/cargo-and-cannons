import type { LedgerEntry } from '../../engine/ledger.ts'
import { formatDucats } from '../format.ts'
import { GAIN_TEXT, LOSS_TEXT, PARCHMENT_CARD } from '../theme.ts'

type LedgerCardProps = {
  ledger: readonly LedgerEntry[]
  onClose: () => void
}

/** The purse's account book, opened from the purse in the HUD: where each ducat came from and went. */
export const LedgerCard = ({ ledger, onClose }: LedgerCardProps) => {
  const lines = [...ledger].reverse()
  const income = sumWhere(ledger, (amount) => amount > 0)
  const spent = sumWhere(ledger, (amount) => amount < 0)
  return (
    <div
      className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-7rem)] flex-col gap-2 px-4 py-3 font-serif`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-stone-900">Рахункова книга</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xl leading-none text-stone-500 hover:text-stone-900"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>
      {lines.length === 0 ? (
        <p className="font-sans text-sm text-stone-500">
          Поки жодного запису. Тут з'являтиметься кожна купівля, продаж і плата.
        </p>
      ) : (
        <>
          <p className="flex justify-between font-sans text-xs text-stone-500 tabular-nums">
            <span>
              Прийшло <span className={GAIN_TEXT}>{formatDucats(income)}</span>
            </span>
            <span>
              Пішло <span className={LOSS_TEXT}>{formatDucats(-spent)}</span>
            </span>
          </p>
          <ol className="-mx-1 flex flex-col overflow-y-auto font-sans text-sm">
            {lines.map((entry, index) => (
              <li
                key={`${entry.fromDay}-${index}`}
                className="flex items-baseline gap-2 border-b border-amber-900/10 px-1 py-1 last:border-0"
              >
                <span className="w-14 shrink-0 text-xs text-stone-500 tabular-nums">
                  {dayText(entry)}
                </span>
                <span className="min-w-0 flex-1 text-stone-800">{entry.label}</span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${entry.amount > 0 ? GAIN_TEXT : LOSS_TEXT}`}
                >
                  {entry.amount > 0 ? '+' : '−'}
                  {formatDucats(Math.abs(entry.amount))}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}

const dayText = ({ fromDay, toDay }: LedgerEntry): string =>
  fromDay === toDay ? `день ${fromDay}` : `дні ${fromDay}–${toDay}`

const sumWhere = (ledger: readonly LedgerEntry[], keep: (amount: number) => boolean): number =>
  ledger.reduce((sum, entry) => (keep(entry.amount) ? sum + entry.amount : sum), 0)
