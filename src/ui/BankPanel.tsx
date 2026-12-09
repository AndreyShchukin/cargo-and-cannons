import { useState } from 'react'
import {
  BANKS,
  BILL_OF_EXCHANGE_FEE,
  DEPOSIT_RATE_PER_YEAR,
  GRACE_DAYS,
  LOAN_DAYS,
  LOAN_RATE_PER_MONTH,
  MIN_LOAN,
  OVERDUE_RATE_PER_MONTH,
  type BankPortId,
} from '../data/bank.ts'
import { PORTS } from '../data/ports.ts'
import { daysToDue, drawable, loanDue, withdrawalFee } from '../engine/bank.ts'
import { loanLimitOf, type GameState } from '../state/game.ts'
import { formatDays, formatDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { BUY_BUTTON, INK_INPUT, LOSS_TEXT, SELL_BUTTON } from './theme.ts'

export type BankActions = {
  deposit: (amount: number) => void
  withdraw: (amount: number) => void
  borrow: (amount: number) => void
  repay: (amount: number) => void
}

type BankPanelProps = { game: GameState; portId: BankPortId; bankActions: BankActions }

const CARD = 'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'
const LABEL = 'text-xs tracking-wide text-stone-500 uppercase'

/** The counting-house: a deposit that keeps money safe from pirates, and a loan against the estate. */
export const BankPanel = ({ game, portId, bankActions }: BankPanelProps) => (
  <div className="flex flex-col gap-3 font-sans">
    <p className="font-serif text-stone-700 italic">
      {BANKS[portId].name}. За дубовою стійкою клерк гортає грубу книгу. Гроші на рахунку не забере
      ні пірат, ні шторм, а рахунок той самий у кожному банку.
    </p>
    <div className="grid gap-3 md:grid-cols-2">
      <DepositCard game={game} portId={portId} actions={bankActions} />
      <LoanCard game={game} actions={bankActions} />
    </div>
  </div>
)

type CardProps = { game: GameState; actions: BankActions }

const DepositCard = ({ game, portId, actions }: CardProps & { portId: BankPortId }) => {
  const { bank, player } = game
  const onDeposit = drawable(bank)
  const [text, setText] = useState('')
  const amount = toAmount(text)
  const fee = withdrawalFee(bank, portId, amount || onDeposit)
  return (
    <article className={CARD}>
      <header>
        <p className={LABEL}>Вклад</p>
        <p className="font-serif text-2xl font-bold text-stone-900 tabular-nums">
          {formatDucats(onDeposit)}
        </p>
        <p className="text-xs text-stone-500">
          Росте на {formatPercent(DEPOSIT_RATE_PER_YEAR)} за рік днів у морі.
        </p>
      </header>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума вкладу"
        maxOptions={[
          { label: 'весь гаманець', value: Math.floor(player.gold) },
          { label: 'увесь вклад', value: onDeposit },
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={amount <= 0 || amount > player.gold}
          onClick={() => {
            actions.deposit(amount)
            setText('')
          }}
          className={`whitespace-nowrap py-1.5! ${BUY_BUTTON}`}
        >
          Покласти
        </button>
        <button
          type="button"
          disabled={amount <= 0 || amount > onDeposit}
          onClick={() => {
            actions.withdraw(amount)
            setText('')
          }}
          className={`whitespace-nowrap py-1.5! ${SELL_BUTTON}`}
        >
          Зняти
        </button>
      </div>
      {bank.depositPort && bank.depositPort !== portId && onDeposit > 0 && (
        <p className="text-xs text-stone-600">
          Вклад покладено в {PORTS[bank.depositPort].name}. Зняти тут можна векселем, збір{' '}
          {formatPercent(BILL_OF_EXCHANGE_FEE)}
          {fee > 0 && amount > 0 ? ` (${formatDucats(fee)})` : ''}.
        </p>
      )}
    </article>
  )
}

const LoanCard = ({ game, actions }: CardProps) => {
  const { bank, player, day } = game
  const [text, setText] = useState('')
  const amount = toAmount(text)
  const limit = loanLimitOf(game)
  const owed = loanDue(bank)
  const left = daysToDue(bank, day)

  if (!bank.loan || left === undefined)
    return (
      <article className={CARD}>
        <header>
          <p className={LABEL}>Позика</p>
          <p className="font-serif text-lg text-stone-900">
            Банк позичить до <span className="font-bold tabular-nums">{formatDucats(limit)}</span>
          </p>
          <p className="text-xs text-stone-500">
            Під {formatPercent(LOAN_RATE_PER_MONTH)} на місяць, на {formatDays(LOAN_DAYS)}. Не
            більше половини того, що ти маєш: корабель, гармати, майстерні, товар.
          </p>
        </header>
        <AmountInput
          text={text}
          onChange={setText}
          label="Сума позики"
          maxOptions={[{ label: 'найбільше', value: limit }]}
        />
        <button
          type="button"
          disabled={amount < MIN_LOAN || amount > limit}
          onClick={() => {
            actions.borrow(amount)
            setText('')
          }}
          className={`whitespace-nowrap py-1.5! ${SELL_BUTTON}`}
        >
          Позичити
        </button>
        {limit < MIN_LOAN && (
          <p className="text-xs text-stone-500">
            Поки ти маєш замало майна, щоб банк позичив бодай {formatDucats(MIN_LOAN)}.
          </p>
        )}
      </article>
    )

  const isLate = left < 0
  return (
    <article className={`${CARD} ${isLate ? 'border-[#8a3a1e]/50' : ''}`}>
      <header>
        <p className={LABEL}>Борг</p>
        <p className="font-serif text-2xl font-bold text-stone-900 tabular-nums">
          {formatDucats(owed)}
        </p>
        <p className={`text-sm ${isLate || left <= 10 ? LOSS_TEXT : 'text-stone-600'}`}>
          {loanStatus(left, bank.loan.dueDay)}
        </p>
      </header>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума повернення"
        maxOptions={[{ label: 'увесь борг', value: Math.min(owed, Math.floor(player.gold)) }]}
      />
      <button
        type="button"
        disabled={amount <= 0 || Math.min(amount, owed) > player.gold}
        onClick={() => {
          actions.repay(amount)
          setText('')
        }}
        className={`whitespace-nowrap py-1.5! ${BUY_BUTTON}`}
      >
        Повернути
      </button>
      <p className="text-xs text-stone-500">
        Якщо не повернути вчасно, борг росте на {formatPercent(OVERDUE_RATE_PER_MONTH)} на місяць, а
        за {formatDays(GRACE_DAYS)} після строку люди банку заберуть своє: вклад, гаманець, товар,
        майстерні, а як не вистачить, продадуть корабель і дадуть старий гой.
      </p>
    </article>
  )
}

const loanStatus = (left: number, dueDay: number): string => {
  if (left > 0) return `Повернути до дня ${dueDay}: лишилось ${formatDays(left)} у морі.`
  if (left === 0) return 'Строк сьогодні!'
  const seizeIn = GRACE_DAYS + left
  return seizeIn > 0
    ? `Прострочено на ${formatDays(-left)}. Через ${formatDays(seizeIn)} банк забере майно.`
    : 'Прострочено. Банк забере майно в першому ж порту.'
}

/** «6%», without the plus sign the trade screens put on margins. */
const formatPercent = (ratio: number): string => `${Math.round(ratio * 100)}%`

const toAmount = (text: string): number => {
  const value = Number(text)
  return Number.isInteger(value) && value > 0 ? value : 0
}

type AmountInputProps = {
  text: string
  onChange: (text: string) => void
  label: string
  maxOptions: readonly { label: string; value: number }[]
}

const AmountInput = ({ text, onChange, label, maxOptions }: AmountInputProps) => (
  <div className="flex flex-col gap-1.5">
    <label className="flex items-center gap-2">
      <Coin className="h-5 w-5 shrink-0" />
      <input
        type="number"
        min={1}
        step={1}
        inputMode="numeric"
        placeholder="сума"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className={`h-9 w-full min-w-0 ${INK_INPUT}`}
      />
    </label>
    <div className="flex flex-wrap gap-1">
      {maxOptions.map((option) => (
        <button
          key={option.label}
          type="button"
          disabled={option.value <= 0}
          onClick={() => onChange(String(option.value))}
          className={`rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-stone-600 hover:bg-amber-900/10 disabled:opacity-40`}
        >
          {option.label}: {formatDucats(option.value)}
        </button>
      ))}
    </div>
  </div>
)
