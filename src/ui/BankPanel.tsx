import { useState } from 'react'
import {
  BANK_PORTS,
  BANKS,
  EARLY_REPAY_FEE,
  GRACE_DAYS,
  MIN_DEPOSIT,
  MIN_LOAN,
  OVERDUE_RATE_PER_YEAR,
  type BankPortId,
} from '../data/bank.ts'
import { PORTS } from '../data/ports.ts'
import { levelOf } from '../engine/career.ts'
import {
  contractsAllowed,
  DEPOSIT_DAYS,
  depositsOf,
  drawable,
  LOAN_DAYS,
  loansOf,
  nextSeasonDay,
  offeredRate,
  owedOn,
  payoutOf,
  repaymentCost,
  seasonOf,
  seasonRates,
  withdrawalFee,
  type Contract,
  type LoanContract,
} from '../engine/bank.ts'
import { customerOf, loanLimitOf, type GameState } from '../state/game.ts'
import { formatRate } from './bankText.ts'
import { formatDays, formatDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { BUY_BUTTON, INK_INPUT, LOSS_TEXT, SELL_BUTTON } from './theme.ts'

export type BankActions = {
  deposit: (amount: number) => void
  withdraw: (amount: number) => void
  signDeposit: (amount: number, days: number) => void
  borrow: (amount: number, days: number) => void
  repay: (id: number, amount: number) => void
}

type BankPanelProps = { game: GameState; portId: BankPortId; bankActions: BankActions }

const CARD = 'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'
const LABEL = 'text-xs tracking-wide text-stone-500 uppercase'
const NOTE = 'text-xs text-stone-500'

/**
 * The counting-house: money kept safe for nothing, deposit contracts that
 * lock it for a term at the season's rate, loans that must come back by the
 * end of theirs. The full hall with its chalk board and wax seals comes later;
 * this is the clerk's ledger with the same rules.
 */
export const BankPanel = ({ game, portId, bankActions }: BankPanelProps) => {
  const until = nextSeasonDay(game.day)
  const { isMoratorium } = seasonRates(portId, game.day)
  return (
    <div className="flex flex-col gap-3 font-sans">
      <p className="font-serif text-stone-700 italic">
        {BANKS[portId].name}. Ставки цього сезону діють до дня {until}. Договір тримає ставку дня
        підпису до кінця терміну.
      </p>
      {isMoratorium && (
        <p className={`rounded border border-[#8a3a1e]/40 bg-[#8a3a1e]/5 p-2 text-sm ${LOSS_TEXT}`}>
          Банк оголосив мораторій: цього сезону не приймає вкладів, а дозрілі договори виплатить
          лише з дня {until}.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <RatesCard game={game} portId={portId} />
        <ContractsCard game={game} actions={bankActions} />
        <DepositContractCard game={game} portId={portId} actions={bankActions} />
        <LoanCard game={game} portId={portId} actions={bankActions} />
        <SafekeepingCard game={game} portId={portId} actions={bankActions} />
      </div>
    </div>
  )
}

type CardProps = { game: GameState; actions: BankActions }
type HereProps = CardProps & { portId: BankPortId }

/** This bank's rates for the captain, and the other banks' as last heard. */
const RatesCard = ({ game, portId }: { game: GameState; portId: BankPortId }) => {
  const customer = customerOf(game, portId)
  const rate = (kind: 'deposit' | 'loan', days: number) =>
    formatRate(offeredRate(game.bank, customer, kind, portId, days, game.day))
  const others = BANK_PORTS.filter((port) => port !== portId && game.bank.seen[port] !== undefined)
  return (
    <article className={CARD}>
      <p className={LABEL}>Дошка ставок, на рік</p>
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-left text-xs text-stone-500">
            <th className="font-normal">Вклад</th>
            {DEPOSIT_DAYS.map((days) => (
              <th key={days} className="text-right font-normal">
                {days} дн.
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="text-stone-600">тобі</td>
            {DEPOSIT_DAYS.map((days) => (
              <td key={days} className="text-right font-semibold text-stone-900">
                {rate('deposit', days)}
              </td>
            ))}
          </tr>
        </tbody>
        <thead>
          <tr className="text-left text-xs text-stone-500">
            <th className="pt-2 font-normal">Позика</th>
            {LOAN_DAYS.map((days) => (
              <th key={days} className="pt-2 text-right font-normal">
                {days} дн.
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="text-stone-600">тобі</td>
            {LOAN_DAYS.map((days) => (
              <td key={days} className="text-right font-semibold text-stone-900">
                {rate('loan', days)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      {others.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className={NOTE}>Інші банки, як ти чув (звичайні ставки, без твоїх знижок):</p>
          <ul className="flex flex-col gap-0.5 text-sm">
            {others.map((port) => {
              const seen = game.bank.seen[port] ?? game.day
              const known = seasonRates(port, seen)
              const isOld = seasonOf(seen) !== seasonOf(game.day)
              return (
                <li key={port} className="flex justify-between gap-2">
                  <span className="truncate">{PORTS[port].name}</span>
                  <span className="text-stone-700 tabular-nums">
                    {formatRate(known.deposit)} / {formatRate(known.loan)}
                    <span className={`ml-1 text-xs ${isOld ? LOSS_TEXT : 'text-stone-500'}`}>
                      день {seen}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <p className={NOTE}>
          Ставок інших банків ти ще не знаєш: зайди в їхні порти або послухай моряків з тих міст у
          таверні.
        </p>
      )}
    </article>
  )
}

const ContractsCard = ({ game, actions }: CardProps) => {
  const { bank, day } = game
  const allowed = contractsAllowed(levelOf(game.career))
  return (
    <article className={CARD}>
      <header className="flex items-baseline justify-between gap-2">
        <p className={LABEL}>Скринька договорів</p>
        <p className="text-xs text-stone-500 tabular-nums">
          {bank.contracts.length} з {allowed}
        </p>
      </header>
      {bank.contracts.length === 0 ? (
        <p className={NOTE}>Жодного договору ще не підписано.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {depositsOf(bank).map((contract) => (
            <ContractRow key={contract.id} contract={contract} day={day} />
          ))}
          {loansOf(bank).map((loan) => (
            <LoanRow key={loan.id} loan={loan} game={game} actions={actions} />
          ))}
        </ul>
      )}
    </article>
  )
}

const termText = (contract: Contract, day: number): string => {
  const left = contract.ends - day
  if (left > 0) return `до дня ${contract.ends}, ще ${formatDays(left)}`
  if (left === 0) return 'строк сьогодні'
  return `строк минув ${formatDays(-left)} тому`
}

const ContractRow = ({ contract, day }: { contract: Contract; day: number }) =>
  contract.kind === 'deposit' ? (
    <li className="rounded border border-amber-900/20 p-2 text-sm">
      <p className="flex justify-between gap-2">
        <span className="font-semibold text-stone-900">Вклад · {PORTS[contract.port].name}</span>
        <span className="tabular-nums">{formatDucats(contract.principal)}</span>
      </p>
      <p className={NOTE}>
        {formatRate(contract.rate)} на рік, {termText(contract, day)}. Виплатять{' '}
        {formatDucats(payoutOf(contract))}
        {day >= contract.ends ? ', щойно банк зніме мораторій' : ''}.
      </p>
    </li>
  ) : null

const LoanRow = ({ loan, game, actions }: { loan: LoanContract } & CardProps) => {
  const { day, player } = game
  const [text, setText] = useState('')
  const owed = owedOn(loan)
  const amount = Math.min(toAmount(text), owed)
  const cost = repaymentCost(loan, amount, day)
  const left = loan.ends - day
  const isLate = left < 0
  return (
    <li
      className={`flex flex-col gap-1.5 rounded border p-2 text-sm ${isLate ? 'border-[#8a3a1e]/50' : 'border-amber-900/20'}`}
    >
      <p className="flex justify-between gap-2">
        <span className="font-semibold text-stone-900">Позика · {PORTS[loan.port].name}</span>
        <span className={`tabular-nums ${isLate ? LOSS_TEXT : ''}`}>{formatDucats(owed)}</span>
      </p>
      <p className={`text-xs ${isLate || left <= 10 ? LOSS_TEXT : 'text-stone-500'}`}>
        {formatRate(loan.rate)} на рік, {termText(loan, day)}.
        {isLate &&
          ` Тепер ${formatRate(OVERDUE_RATE_PER_YEAR)} на рік; за ${formatDays(Math.max(0, GRACE_DAYS + left))} банк забере майно.`}
      </p>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума повернення"
        maxOptions={[{ label: 'увесь борг', value: owed }]}
      />
      <button
        type="button"
        disabled={amount <= 0 || cost > player.gold}
        onClick={() => {
          actions.repay(loan.id, amount)
          setText('')
        }}
        className={`whitespace-nowrap py-1.5! ${BUY_BUTTON}`}
      >
        Повернути{amount > 0 ? ` ${formatDucats(cost)}` : ''}
      </button>
      {day < loan.ends && (
        <p className={NOTE}>
          До строку банк бере ще {formatRate(EARLY_REPAY_FEE)} з поверненої суми, але відсотки
          рахуються лише за прожиті дні.
        </p>
      )}
    </li>
  )
}

const TermPicker = ({
  terms,
  chosen,
  onChoose,
  rateOf,
}: {
  terms: readonly number[]
  chosen: number
  onChoose: (days: number) => void
  rateOf: (days: number) => number
}) => (
  <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Термін">
    {terms.map((days) => (
      <button
        key={days}
        type="button"
        role="radio"
        aria-checked={days === chosen}
        onClick={() => onChoose(days)}
        className={`rounded border px-1 py-1 text-xs tabular-nums ${days === chosen ? 'border-amber-900 bg-amber-900/10 font-semibold text-stone-900' : 'border-amber-900/25 text-stone-600 hover:bg-amber-900/5'}`}
      >
        {days} дн. · {formatRate(rateOf(days))}
      </button>
    ))}
  </div>
)

const DepositContractCard = ({ game, portId, actions }: HereProps) => {
  const { bank, player, day } = game
  const [text, setText] = useState('')
  const [days, setDays] = useState<number>(DEPOSIT_DAYS[0] ?? 90)
  const amount = toAmount(text)
  const customer = customerOf(game, portId)
  const rate = offeredRate(bank, customer, 'deposit', portId, days, day)
  const payout = Math.round(amount * (1 + (rate * days) / 365))
  const isFull = bank.contracts.length >= contractsAllowed(customer.level)
  const isShut = seasonRates(portId, day).isMoratorium
  return (
    <article className={CARD}>
      <header>
        <p className={LABEL}>Договір вкладу</p>
        <p className={NOTE}>
          Гроші замкнені до кінця терміну: забрати раніше не можна. Після строку вони лягають на
          зберігання в цьому банку.
        </p>
      </header>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума вкладу"
        maxOptions={[{ label: 'весь гаманець', value: Math.floor(player.gold) }]}
      />
      <TermPicker
        terms={DEPOSIT_DAYS}
        chosen={days}
        onChoose={setDays}
        rateOf={(term) => offeredRate(bank, customer, 'deposit', portId, term, day)}
      />
      {amount >= MIN_DEPOSIT && (
        <p className="text-sm text-stone-700">
          День {day + days}: повернеться{' '}
          <span className="font-semibold tabular-nums">{formatDucats(payout)}</span>.
        </p>
      )}
      <button
        type="button"
        disabled={amount < MIN_DEPOSIT || amount > player.gold || isFull || isShut}
        onClick={() => {
          actions.signDeposit(amount, days)
          setText('')
        }}
        className={`whitespace-nowrap py-1.5! ${BUY_BUTTON}`}
      >
        Підписати договір
      </button>
      {isFull && <p className={NOTE}>Більше договорів банки зараз не пишуть.</p>}
    </article>
  )
}

const LoanCard = ({ game, portId, actions }: HereProps) => {
  const { bank, day } = game
  const [text, setText] = useState('')
  const [days, setDays] = useState<number>(LOAN_DAYS[0] ?? 60)
  const amount = toAmount(text)
  const limit = loanLimitOf(game)
  const customer = customerOf(game, portId)
  const rate = offeredRate(bank, customer, 'loan', portId, days, day)
  const owedAtEnd = Math.round(amount * (1 + rate / 365) ** days)
  const isFull = bank.contracts.length >= contractsAllowed(customer.level)
  return (
    <article className={CARD}>
      <header>
        <p className={LABEL}>Позика</p>
        <p className="font-serif text-lg text-stone-900">
          Банк позичить до <span className="font-bold tabular-nums">{formatDucats(limit)}</span>
        </p>
        <p className={NOTE}>
          Увесь борг у всіх банках не більший за половину майна. Запізнення бачать усі банки.
        </p>
      </header>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума позики"
        maxOptions={[{ label: 'найбільше', value: limit }]}
      />
      <TermPicker
        terms={LOAN_DAYS}
        chosen={days}
        onChoose={setDays}
        rateOf={(term) => offeredRate(bank, customer, 'loan', portId, term, day)}
      />
      {amount >= MIN_LOAN && amount <= limit && (
        <p className="text-sm text-stone-700">
          Повернути до дня {day + days}: близько{' '}
          <span className="font-semibold tabular-nums">{formatDucats(owedAtEnd)}</span>.
        </p>
      )}
      <button
        type="button"
        disabled={amount < MIN_LOAN || amount > limit || isFull}
        onClick={() => {
          actions.borrow(amount, days)
          setText('')
        }}
        className={`whitespace-nowrap py-1.5! ${SELL_BUTTON}`}
      >
        Позичити
      </button>
      {limit < MIN_LOAN && (
        <p className={NOTE}>
          Поки ти маєш замало майна, щоб банк позичив бодай {formatDucats(MIN_LOAN)}.
        </p>
      )}
    </article>
  )
}

const SafekeepingCard = ({ game, portId, actions }: HereProps) => {
  const { bank, player } = game
  const onDeposit = drawable(bank)
  const [text, setText] = useState('')
  const amount = toAmount(text)
  const fee = withdrawalFee(bank, portId, amount || onDeposit)
  return (
    <article className={CARD}>
      <header>
        <p className={LABEL}>На зберіганні · 0%</p>
        <p className="font-serif text-2xl font-bold text-stone-900 tabular-nums">
          {formatDucats(onDeposit)}
        </p>
        <p className={NOTE}>
          Не росте, зате не забере ні пірат, ні шторм, і зняти можна будь-коли. В іншому місті — зі
          збором за вексель.
        </p>
      </header>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума"
        maxOptions={[
          { label: 'весь гаманець', value: Math.floor(player.gold) },
          { label: 'усе зі зберігання', value: onDeposit },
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
      {onDeposit > 0 && amount <= onDeposit && (bank.depositShares || fee > 0) && (
        <p className={NOTE}>
          Спершу знімаються місцеві гроші, далі ті, що з найменшим збором. Збір за{' '}
          {formatDucats(amount || onDeposit)}: {formatDucats(fee)}.
        </p>
      )}
    </article>
  )
}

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
          className="rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-stone-600 hover:bg-amber-900/10 disabled:opacity-40"
        >
          {option.label}: {formatDucats(option.value)}
        </button>
      ))}
    </div>
  </div>
)
