import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BANKS,
  EARLY_REPAY_FEE,
  GRACE_DAYS,
  OVERDUE_RATE_PER_YEAR,
  type BankPortId,
} from '../../data/bank.ts'
import { PORTS } from '../../data/ports.ts'
import {
  contractsAllowed,
  DEPOSIT_DAYS,
  LOAN_DAYS,
  offeredRate,
  seasonRates,
  type ContractKind,
} from '../../engine/bank.ts'
import { levelOf } from '../../engine/career.ts'
import { customerOf, loanLimitOf, type GameState } from '../../state/game.ts'
import type { BankActions } from '../BankPanel.tsx'
import { formatRate } from '../bankText.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { blockerOf, returnedOf } from './deskRules.ts'
import { SealButton } from './SealButton.tsx'

type DeskProps = { game: GameState; portId: BankPortId; actions: BankActions }

const ADDS = [100, 500, 1000, 5000] as const

/**
 * The banker's desk: choose a deposit or a loan, count the sum in stacks of
 * coins, turn an hourglass for the term, and seal the parchment that writes
 * itself as you go.
 */
export const BankerDesk = ({ game, portId, actions }: DeskProps) => {
  const isShut = seasonRates(portId, game.day).isMoratorium
  const [kind, setKind] = useState<ContractKind>(isShut ? 'loan' : 'deposit')
  const [amount, setAmount] = useState(0)
  const [chosenDays, setDays] = useState<number | undefined>(undefined)
  const [written, setWritten] = useState(0)
  const [isFresh, setFresh] = useState(false)
  useEffect(() => {
    if (!isFresh) return
    const id = setTimeout(() => setFresh(false), 2500)
    return () => clearTimeout(id)
  }, [isFresh])
  const seal = useRef<HTMLDivElement>(null)

  const terms: readonly number[] = kind === 'deposit' ? DEPOSIT_DAYS : LOAN_DAYS
  const days =
    chosenDays !== undefined && terms.includes(chosenDays) ? chosenDays : (terms[1] ?? 90)
  const customer = customerOf(game, portId)
  const rateOf = (term: number) => offeredRate(game.bank, customer, kind, portId, term, game.day)
  const rate = rateOf(days)
  const limit = loanLimitOf(game)
  const purse = Math.floor(game.player.gold)
  const most = kind === 'deposit' ? purse : limit
  const returned = returnedOf(kind, amount, rate, days)
  const allowed = contractsAllowed(levelOf(game.career))
  const blocker = blockerOf({
    kind,
    amount,
    most,
    purse,
    limit,
    isShut,
    isFull: game.bank.contracts.length >= allowed,
  })

  const choose = (next: ContractKind) => {
    setKind(next)
    setAmount(0)
    setWritten(0)
  }
  const add = (sum: number) => setAmount((now) => Math.min(most, now + sum))
  const onSealed = () => {
    if (kind === 'deposit') actions.signDeposit(amount, days)
    else actions.borrow(amount, days)
    setFresh(true)
    setAmount(0)
    setWritten(0)
  }

  return (
    <div className="grid gap-4 font-sans md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] short:grid-cols-2 short:gap-2">
      <section className="flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm short:gap-2 short:p-2">
        <div
          role="tablist"
          aria-label="Вид договору"
          className="grid grid-cols-2 overflow-hidden rounded-md border border-amber-900/60"
        >
          {(['deposit', 'loan'] as const).map((each) => (
            <button
              key={each}
              type="button"
              role="tab"
              aria-selected={kind === each}
              disabled={each === 'deposit' && isShut}
              onClick={() => choose(each)}
              className={`min-h-11 py-2 font-semibold disabled:opacity-50 short:min-h-9 short:py-1 ${kind === each ? 'bg-[#5a3a20] text-[#f6ecd6]' : 'text-stone-800'}`}
            >
              {each === 'deposit' ? (isShut ? 'Вклад · мораторій' : 'Вклад') : 'Позика'}
            </button>
          ))}
        </div>
        <div>
          <p className="text-xs tracking-wide text-stone-500 uppercase">Сума</p>
          <CoinPile amount={amount} />
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="font-serif text-3xl font-bold text-stone-900 tabular-nums short:text-2xl">
              {formatDucats(amount)}
            </p>
            <p className="text-xs text-stone-500">
              {kind === 'deposit'
                ? `у гаманці ${formatDucats(purse)}`
                : `позичать до ${formatDucats(limit)}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ADDS.map((sum) => (
            <Chip
              key={sum}
              label={`+${formatAmount(sum)}`}
              onClick={() => add(sum)}
              disabled={amount >= most}
            />
          ))}
          <Chip
            label={kind === 'deposit' ? 'увесь гаманець' : 'найбільше'}
            onClick={() => setAmount(most)}
            disabled={most <= 0}
          />
          <Chip label="скинути" onClick={() => setAmount(0)} disabled={amount === 0} />
        </div>
        <div>
          <p className="text-xs tracking-wide text-stone-500 uppercase">Термін</p>
          <div role="radiogroup" aria-label="Термін" className="mt-1 grid grid-cols-3 gap-1.5">
            {terms.map((term, index) => (
              <button
                key={term}
                type="button"
                role="radio"
                aria-checked={term === days}
                onClick={() => setDays(term)}
                className={`flex min-h-11 flex-col items-center rounded-md border px-1 py-1.5 short:py-1 ${term === days ? 'border-2 border-[#5a3a20] bg-[#ecdcb6]' : 'border-amber-900/30 bg-[#f6ecd6] hover:bg-[#efe1c0]'}`}
              >
                <span className="flex h-8 items-end">
                  <Hourglass size={index} />
                </span>
                <span className="text-sm font-semibold text-stone-900">{term} днів</span>
                <span className="text-xs text-stone-600 tabular-nums">
                  {formatRate(rateOf(term))} на рік
                </span>
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-stone-500">
          Договорів {game.bank.contracts.length} з {allowed}. Ставка тримається до кінця терміну.
        </p>
      </section>

      <section className="flex flex-col gap-3 short:gap-2">
        <div
          className={`relative rounded border border-[#c4a870] bg-[#f4e6c2] px-6 py-5 font-serif text-[17px] leading-relaxed text-[#3a2a1a] shadow-[inset_0_0_30px_rgba(140,100,40,.25)] short:px-3 short:py-2 short:text-[13.5px] short:leading-snug ${isFresh ? 'bank-sealed' : ''}`}
        >
          <h3 className="mb-2 text-center text-xl tracking-wide short:mb-1 short:text-[15px]">
            {kind === 'deposit' ? 'ДОГОВІР ВКЛАДУ' : 'ДОГОВІР ПОЗИКИ'}
          </h3>
          <ContractText
            game={game}
            portId={portId}
            kind={kind}
            amount={amount}
            days={days}
            rate={rate}
            returned={returned}
          />
          <div className="mt-3 flex items-end justify-between gap-3 short:mt-1" ref={seal}>
            <div className="min-w-0 flex-1 border-b border-stone-600 pb-0.5">
              <p
                className="overflow-hidden text-[26px] whitespace-nowrap text-[#1e2a4a] italic short:text-[19px]"
                style={{
                  clipPath: `inset(0 ${100 - Math.max(written, isFresh ? 1 : 0) * 100}% 0 0)`,
                }}
              >
                {game.captain.name}
              </p>
              <p className="font-sans text-[11px] text-stone-500">підпис капітана</p>
            </div>
            <SealButton
              mark={PORTS[portId].name}
              isDisabled={blocker !== undefined}
              onProgress={setWritten}
              onSealed={onSealed}
            />
          </div>
          <p className="mt-1 text-center text-sm text-stone-600 short:text-xs">
            {isFresh
              ? 'Скріплено. Сувій лежить у скриньці договорів.'
              : (blocker ?? 'Натисни й тримай печатку, щоб скріпити договір.')}
          </p>
        </div>
        <p className="hidden text-xs text-stone-500 md:block">
          {kind === 'deposit'
            ? 'Поки тримаєш печатку, перо дописує підпис. Відпустиш раніше — нічого не підписано.'
            : `Після строку борг росте на ${formatRate(OVERDUE_RATE_PER_YEAR)} на рік, а через ${GRACE_DAYS} днів люди банку заберуть майно. Усі банки пам'ятають запізнення.`}
        </p>
      </section>

      {amount > 0 && (
        <div className="sticky -bottom-3 -mx-3 flex items-center gap-3 border-t border-amber-900/40 bg-[#ecdcb6] px-3 pt-2 pb-5 md:hidden short:hidden">
          <p className="min-w-0 flex-1 text-sm">
            <b className="block truncate font-serif text-base tabular-nums">
              {formatAmount(amount)} → {formatDucats(returned)}
            </b>
            день {game.day + days} · {formatRate(rate)} на рік
          </p>
          <button
            type="button"
            onClick={() => seal.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="min-h-11 shrink-0 rounded-md bg-[#5a3a20] px-4 font-semibold text-[#f6ecd6]"
          >
            До печатки ↓
          </button>
        </div>
      )}
    </div>
  )
}

type TextProps = {
  game: GameState
  portId: BankPortId
  kind: ContractKind
  amount: number
  days: number
  rate: number
  returned: number
}

const Mark = ({ children }: { children: ReactNode }) => (
  <span className="rounded-sm bg-[#c4963c]/25 px-1 font-bold">{children}</span>
)

/** The parchment rewrites itself as the sum and term change. */
const ContractText = ({ game, portId, kind, amount, days, rate, returned }: TextProps) => {
  const bank = BANKS[portId].name
  const ends = game.day + days
  if (kind === 'deposit')
    return (
      <p>
        Я, капітан <b>{game.captain.name}</b>, кладу в {bank} <Mark>{formatDucats(amount)}</Mark> на{' '}
        <Mark>{days} днів</Mark> під <Mark>{formatRate(rate)} на рік</Mark>. Банк поверне{' '}
        <Mark>{formatDucats(returned)}</Mark> на день <b>{ends}</b> і покладе їх на зберігання в
        місті {PORTS[portId].name}. Раніше строку гроші не видаються.
      </p>
    )
  return (
    <p>
      Я, капітан <b>{game.captain.name}</b>, позичаю в {bank} <Mark>{formatDucats(amount)}</Mark> на{' '}
      <Mark>{days} днів</Mark> під <Mark>{formatRate(rate)} на рік</Mark> і поверну близько{' '}
      <Mark>{formatDucats(returned)}</Mark> до дня <b>{ends}</b>. Раніше строку — відсотки за
      прожиті дні і ще {formatRate(EARLY_REPAY_FEE)} з поверненої суми.
    </p>
  )
}

const Chip = ({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled: boolean
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="min-h-11 rounded-full border border-amber-900/40 bg-[#f3e6c6] px-3 text-sm font-semibold whitespace-nowrap text-stone-800 active:scale-[0.96] disabled:opacity-40 short:min-h-8 short:px-2 short:text-xs"
  >
    {label}
  </button>
)

/** Stacks of ten coins, a coin for each hundred (each thousand past ten thousand). */
const CoinPile = ({ amount }: { amount: number }) => {
  const unit = amount > 10_000 ? 1000 : 100
  const coins = Math.min(100, Math.round(amount / unit))
  const stacks = Array.from({ length: Math.ceil(coins / 10) }, (_, index) =>
    Math.min(10, coins - index * 10),
  )
  return (
    <div
      aria-hidden="true"
      className="mt-1 flex h-[86px] items-end gap-1.5 border-b-[3px] border-[#8a6440] px-1 short:hidden"
    >
      {stacks.map((count, index) => (
        <div key={index} className="bank-stack flex flex-col-reverse items-center">
          {Array.from({ length: count }, (_, coin) => (
            <span
              key={coin}
              className={`-mt-[3px] h-2 w-8 rounded-[50%] border border-[#8a6420] ${coin % 2 ? 'bg-[#e0b860]' : 'bg-[#c99a40]'}`}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/** A small hourglass, larger for a longer term. */
const Hourglass = ({ size }: { size: number }) => (
  <svg
    viewBox="0 0 20 30"
    width={14 + size * 3}
    height={21 + size * 4.5}
    aria-hidden="true"
    className="mb-0.5 short:hidden"
  >
    <path d="M3 2h14M3 28h14" stroke="#5a3a20" strokeWidth="2.4" />
    <path
      d="M5 3Q5 12 10 15Q15 12 15 3ZM5 27Q5 18 10 15Q15 18 15 27Z"
      fill="#f6ecd6"
      stroke="#5a3a20"
      strokeWidth="1.2"
    />
    <path
      d={`M7 ${8 + size}Q10 13 13 ${8 + size}Z M6.5 26Q10 ${20 - size * 2} 13.5 26Z`}
      fill="#c99a40"
    />
  </svg>
)
