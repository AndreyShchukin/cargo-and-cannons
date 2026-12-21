import { useState } from 'react'
import { EARLY_REPAY_FEE, GRACE_DAYS, OVERDUE_RATE_PER_YEAR } from '../../data/bank.ts'
import { PORTS } from '../../data/ports.ts'
import {
  contractsAllowed,
  depositsOf,
  loansOf,
  nextSeasonDay,
  owedOn,
  payoutOf,
  repaymentCost,
  seasonRates,
  type DepositContract,
  type LoanContract,
} from '../../engine/bank.ts'
import { levelOf } from '../../engine/career.ts'
import type { GameState } from '../../state/game.ts'
import type { BankActions } from '../BankPanel.tsx'
import { formatRate } from '../bankText.ts'
import { formatDays, formatDucats } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { INK_INPUT, LOSS_TEXT } from '../theme.ts'

type ChestProps = { game: GameState; actions: BankActions }

const SCROLL =
  'relative flex flex-col gap-1.5 rounded-md border border-[#c4a870] bg-[#f4e6c2] px-3.5 pt-7 pb-3.5 text-sm shadow-[inset_0_0_20px_rgba(140,100,40,.2)] before:absolute before:-top-1.5 before:-right-1 before:-left-1 before:h-3 before:rounded-md before:bg-linear-to-b before:from-[#e2cc98] before:to-[#b8995c] after:absolute after:-right-1 after:-bottom-1.5 after:-left-1 after:h-3 after:rounded-md after:bg-linear-to-b after:from-[#e2cc98] after:to-[#b8995c]'

/** Every contract as a sealed scroll: days left, what it comes to, a black band once late. */
export const ContractChest = ({ game, actions }: ChestProps) => {
  const { bank, day } = game
  const allowed = contractsAllowed(levelOf(game.career))
  const empty = Math.max(0, allowed - bank.contracts.length)
  return (
    <section className="flex flex-col gap-3 font-sans">
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 short:grid-cols-3!">
        {depositsOf(bank).map((contract) => (
          <DepositScroll key={contract.id} contract={contract} day={day} />
        ))}
        {loansOf(bank).map((loan) => (
          <LoanScroll key={loan.id} loan={loan} game={game} actions={actions} />
        ))}
        {Array.from({ length: empty }, (_, index) => (
          <li
            key={`empty-${index}`}
            className="grid min-h-32 place-items-center rounded-md border-2 border-dashed border-amber-900/25 p-3 text-center text-sm text-stone-500 italic"
          >
            Тут лягатиме договір
          </li>
        ))}
      </ul>
      <p className="font-serif text-sm text-stone-600 italic">
        Договорів {bank.contracts.length} з {allowed}, ще один кожні 20 рівнів. Дозрілий вклад сам
        лягає в скарбницю свого банку. Чорна стрічка — запізнення: його пам'ятають усі банки.
      </p>
    </section>
  )
}

/** A ring that empties as the term runs out. */
const DaysRing = ({ left, total }: { left: number; total: number }) => {
  const share = Math.max(0, Math.min(1, left / total))
  const length = 2 * Math.PI * 10
  return (
    <svg viewBox="0 0 26 26" className="size-6 shrink-0" aria-hidden="true">
      <circle cx="13" cy="13" r="10" fill="none" stroke="#d8c49a" strokeWidth="4" />
      <circle
        cx="13"
        cy="13"
        r="10"
        fill="none"
        stroke="#5a3a20"
        strokeWidth="4"
        strokeDasharray={length}
        strokeDashoffset={length * (1 - share)}
        transform="rotate(-90 13 13)"
      />
    </svg>
  )
}

const Wax = ({ isBlack = false }: { isBlack?: boolean }) => (
  <span
    aria-hidden="true"
    className={`absolute top-2 right-2.5 size-7 rounded-full ${isBlack ? 'bg-[#1e1a1c]' : 'bg-[radial-gradient(circle_at_35%_30%,#d24a3a,#8a1e14_70%)]'}`}
  />
)

const termLine = (ends: number, day: number): string => {
  const left = ends - day
  if (left > 0) return `ще ${formatDays(left)} · до дня ${ends}`
  if (left === 0) return 'строк сьогодні'
  return `строк минув ${formatDays(-left)} тому`
}

const DepositScroll = ({ contract, day }: { contract: DepositContract; day: number }) => {
  const isHeld = day >= contract.ends && seasonRates(contract.port, day).isMoratorium
  return (
    <li className={`${SCROLL} ${isHeld ? 'shadow-[0_0_0_3px_#e8c66e,0_0_18px_#e8c66e]' : ''}`}>
      <Wax />
      <h4 className="font-serif text-lg font-bold">Вклад · {PORTS[contract.port].name}</h4>
      <p className="font-serif text-xl font-bold tabular-nums">
        {formatDucats(contract.principal)} → {formatDucats(payoutOf(contract))}
      </p>
      <p className="flex items-center gap-2 text-stone-600">
        <DaysRing left={contract.ends - day} total={contract.ends - contract.signed} />
        {termLine(contract.ends, day)}
      </p>
      <p className="text-xs text-stone-600">
        {formatRate(contract.rate)} на рік
        {isHeld && (
          <>
            {' '}
            <span className="ml-1 inline-block -rotate-6 border-2 border-[#c0603e] px-1.5 text-[11px] tracking-widest text-[#b0503a]">
              МОРАТОРІЙ
            </span>{' '}
            виплатять з дня {nextSeasonDay(day)}
          </>
        )}
      </p>
    </li>
  )
}

const LoanScroll = ({ loan, game, actions }: { loan: LoanContract } & ChestProps) => {
  const { day, player } = game
  const [isOpen, setOpen] = useState(false)
  const [text, setText] = useState('')
  const owed = owedOn(loan)
  const typed = Number(text)
  const amount = Number.isInteger(typed) && typed > 0 ? Math.min(typed, owed) : 0
  const cost = repaymentCost(loan, amount, day)
  const left = loan.ends - day
  const isLate = left < 0
  return (
    <li className={`${SCROLL} ${isLate ? 'border-[#2a1a10] pl-10' : ''}`}>
      {isLate && (
        <span aria-hidden="true" className="absolute top-0 bottom-0 left-4 w-3.5 bg-[#1e1a1c]" />
      )}
      <Wax isBlack={isLate} />
      <h4 className="font-serif text-lg font-bold">Позика · {PORTS[loan.port].name}</h4>
      <p className={`font-serif text-xl font-bold tabular-nums ${isLate ? LOSS_TEXT : ''}`}>
        {formatDucats(owed)}
      </p>
      <p
        className={`flex items-center gap-2 ${isLate || left <= 10 ? LOSS_TEXT : 'text-stone-600'}`}
      >
        <DaysRing left={left} total={loan.ends - loan.signed} />
        {termLine(loan.ends, day)}
      </p>
      <p className="text-xs text-stone-600">
        {isLate
          ? `Тепер ${formatRate(OVERDUE_RATE_PER_YEAR)} на рік. Стягнення ${GRACE_DAYS + left > 0 ? `через ${formatDays(GRACE_DAYS + left)}` : 'в першому ж порту'}.`
          : `${formatRate(loan.rate)} на рік. Раніше строку — ще ${formatRate(EARLY_REPAY_FEE)} з суми.`}
      </p>
      {isOpen ? (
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
              onChange={(event) => setText(event.target.value)}
              aria-label="Сума повернення"
              className={`h-10 w-full min-w-0 ${INK_INPUT}`}
            />
          </label>
          <button
            type="button"
            onClick={() => setText(String(owed))}
            className="self-start rounded px-1.5 py-0.5 text-xs text-stone-600 hover:bg-amber-900/10"
          >
            увесь борг: {formatDucats(owed)}
          </button>
          <button
            type="button"
            disabled={amount <= 0 || cost > player.gold}
            onClick={() => {
              actions.repay(loan.id, amount)
              setText('')
              setOpen(false)
            }}
            className="min-h-11 rounded-md bg-[#5a3a20] px-3 font-semibold text-[#f6ecd6] disabled:opacity-40"
          >
            {amount > 0 ? `Віддати ${formatDucats(cost)}` : 'Віддати'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-auto min-h-11 rounded-md border border-amber-900/50 bg-[#f0e2c2] px-3 font-semibold"
        >
          Повернути…
        </button>
      )}
    </li>
  )
}
