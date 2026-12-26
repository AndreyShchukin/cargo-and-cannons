import type { ReactNode } from 'react'
import { PORT_IDS, type PortId } from '../../data/ports.ts'
import type { OfficerRole } from '../../data/crew.ts'
import { daysToDue, drawable, homeSavings, loanDue } from '../../engine/bank.ts'
import { dailyBudget, type BudgetLine } from '../../engine/budget.ts'
import { holdingIn } from '../../engine/realEstate.ts'
import type { GameState } from '../../state/game.ts'
import { CrewDeck } from '../deck/CrewDeck.tsx'
import { formatDays, formatDucats, formatSignedDucats } from '../format.ts'
import { PortsView } from '../holdings/PortsView.tsx'
import { GAIN_TEXT, LOSS_TEXT, PARCHMENT_CARD } from '../theme.ts'
import { ChestIcon, CoinIcon, SailorIcon } from './HudIcons.tsx'

const HOLDINGS_TABS = ['ports', 'people', 'money'] as const

export type HoldingsTab = (typeof HOLDINGS_TABS)[number]

const TAB_LOOKS = {
  ports: { label: 'Порти', Icon: ChestIcon },
  people: { label: 'Люди', Icon: SailorIcon },
  money: { label: 'Гроші', Icon: CoinIcon },
} as const satisfies Record<HoldingsTab, { label: string; Icon: (p: { className?: string }) => ReactNode }>

type HoldingsCardProps = {
  game: GameState
  tab: HoldingsTab
  onTab: (tab: HoldingsTab) => void
  onDismissOfficer: (role: OfficerRole) => void
  onOpenFleet: () => void
  /** Goes to a port with the player's property. */
  onGoTo: (portId: PortId) => void
  onClose: () => void
}

/**
 * Everything the player owns and keeps, in one place: what lies in which
 * port, who is in their pay, and what a day costs and brings in.
 */
export const HoldingsCard = ({
  game,
  tab,
  onTab,
  onDismissOfficer,
  onOpenFleet,
  onGoTo,
  onClose,
}: HoldingsCardProps) => (
  <div
    className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-var(--hud-right-bottom,4.5rem)-1.5rem)] flex-col gap-2 px-4 py-3 font-serif`}
  >
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="font-semibold text-stone-900">Володіння</h3>
      <button
        type="button"
        onClick={onClose}
        className="text-xl leading-none text-stone-500 hover:text-stone-900"
        aria-label="Закрити"
      >
        ×
      </button>
    </div>
    <div role="tablist" className="flex gap-1 border-b border-amber-900/25 font-sans text-sm">
      {HOLDINGS_TABS.map((id) => {
        const { label, Icon } = TAB_LOOKS[id]
        const isActive = id === tab
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTab(id)}
            className={`-mb-px flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-t border px-2 whitespace-nowrap ${
              isActive
                ? 'border-amber-900/25 border-b-[#f4e9cc] bg-[#f4e9cc] font-semibold text-stone-900'
                : 'border-transparent text-stone-600 hover:text-stone-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        )
      })}
    </div>
    <div role="tabpanel" className="flex min-h-0 flex-col">
      {tab === 'ports' && <PortsView game={game} onGoTo={onGoTo} />}
      {tab === 'people' && (
        <CrewDeck game={game} onDismissOfficer={onDismissOfficer} onOpenFleet={onOpenFleet} />
      )}
      {tab === 'money' && (
        <div className="-mx-1 overflow-y-auto px-1 pb-1">
          <MoneyTab game={game} />
        </div>
      )}
    </div>
  </div>
)

const MoneyTab = ({ game }: { game: GameState }) => {
  const { costs, income, net } = dailyBudget(game)
  const { bank } = game
  const tills = PORT_IDS.reduce((sum, portId) => sum + holdingIn(game.estate, portId).till, 0)
  const owed = loanDue(bank)
  const left = daysToDue(bank, game.day)
  return (
    <div className="flex flex-col gap-3 font-sans text-sm">
      <BudgetList title="Щодня йде" lines={costs} tone={LOSS_TEXT} sign="−" empty="Нічого." />
      <BudgetList
        title="Щодня приходить (приблизно)"
        lines={income}
        tone={GAIN_TEXT}
        sign="+"
        empty="Поки нічого: заробляє тільки твоя торгівля."
      />
      <p className="flex items-baseline justify-between border-t border-amber-900/25 pt-2">
        <span className="font-semibold text-stone-800">За день</span>
        <span className={`font-semibold tabular-nums ${net >= 0 ? GAIN_TEXT : LOSS_TEXT}`}>
          {formatSignedDucats(net)}
        </span>
      </p>
      <p className="-mt-2 text-xs text-stone-500">
        Без твоєї власної торгівлі. Майстерні складають товар у склад, а гроші за нього приходять,
        коли його продаси ти чи управитель.
      </p>

      <section className="flex flex-col gap-1 border-t border-amber-900/25 pt-2">
        <h4 className="text-xs tracking-wide text-stone-500 uppercase">Гроші зараз</h4>
        <Sum label="Гаманець" amount={game.player.gold} />
        <Sum label="Вклад у банку" amount={drawable(bank)} />
        {homeSavings(bank) > 0 && <Sum label="Скриня на острові" amount={homeSavings(bank)} />}
        {tills > 0 && <Sum label="Рента в міських касах" amount={tills} />}
        {owed > 0 && (
          <Sum
            label={
              left !== undefined && left >= 0
                ? `Борг банку, повернути за ${formatDays(left)}`
                : 'Борг банку, прострочено'
            }
            amount={owed}
            isDebt
          />
        )}
      </section>
    </div>
  )
}

const BudgetList = ({
  title,
  lines,
  tone,
  sign,
  empty,
}: {
  title: string
  lines: readonly BudgetLine[]
  tone: string
  sign: string
  empty: string
}) => (
  <section className="flex flex-col gap-1">
    <h4 className="text-xs tracking-wide text-stone-500 uppercase">{title}</h4>
    {lines.length === 0 ? (
      <p className="text-xs text-stone-500">{empty}</p>
    ) : (
      <ul className="flex flex-col gap-1">
        {lines.map((line) => (
          <li key={line.label} className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 text-stone-800">
              {line.label}
              {line.note && <span className="text-xs text-stone-500"> · {line.note}</span>}
            </span>
            <span className={`shrink-0 tabular-nums ${line.amount < 0 ? LOSS_TEXT : tone}`}>
              {line.amount < 0 ? '−' : sign}
              {formatDucats(Math.abs(line.amount))}
            </span>
          </li>
        ))}
      </ul>
    )}
  </section>
)

const Sum = ({ label, amount, isDebt = false }: { label: string; amount: number; isDebt?: boolean }) => (
  <p className="flex items-baseline justify-between gap-2">
    <span className="text-stone-700">{label}</span>
    <span className={`shrink-0 tabular-nums ${isDebt ? LOSS_TEXT : 'text-stone-900'}`}>
      {formatDucats(amount)}
    </span>
  </p>
)
