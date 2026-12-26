import type { ReactNode } from 'react'
import { GOOD_IDS, GOODS } from '../../data/goods.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { MANORS, manorYield } from '../../data/realEstate.ts'
import type { OfficerRole } from '../../data/crew.ts'
import { WORKSHOPS } from '../../data/workshops.ts'
import { daysToDue, drawable, homeSavings, loanDue } from '../../engine/bank.ts'
import {
  dailyBudget,
  portsWithHoldings,
  workshopsOwnedIn,
  type BudgetLine,
} from '../../engine/budget.ts'
import {
  dailyOutput,
  freeWarehouseSpace,
  daysOfInputLeft,
  missingInputs,
  openedIn,
  ownedWorkshop,
  rebuildDoneDay,
  warehouseCapacityIn,
  warehouseIn,
  warehouseLevelIn,
  workshopLevelOf,
} from '../../engine/production.ts'
import { holdingIn, rentIn } from '../../engine/realEstate.ts'
import { emptyCargo, totalUnits, type Cargo } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDays, formatDucats, formatSignedDucats } from '../format.ts'
import { GoodIcon } from '../GoodIcon.tsx'
import { Stars } from '../StewardSection.tsx'
import { GAIN_TEXT, LOSS_TEXT, PARCHMENT_CARD } from '../theme.ts'
import { WorkshopIcon } from '../WorkshopIcon.tsx'
import { CaskIcon, ChestIcon, CoinIcon, SailorIcon } from './HudIcons.tsx'
import { CrewDeck } from '../deck/CrewDeck.tsx'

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
    {tab === 'people' ? (
      <div role="tabpanel" className="flex min-h-0 flex-col">
        <CrewDeck game={game} onDismissOfficer={onDismissOfficer} onOpenFleet={onOpenFleet} />
      </div>
    ) : (
      <div role="tabpanel" className="-mx-1 flex flex-col gap-3 overflow-y-auto px-1 pb-1">
        {tab === 'ports' && <PortsTab game={game} />}
        {tab === 'money' && <MoneyTab game={game} />}
      </div>
    )}
  </div>
)

const PortsTab = ({ game }: { game: GameState }) => {
  const ports = portsWithHoldings(game.estate)
  if (ports.length === 0)
    return (
      <p className="font-sans text-sm text-stone-500">
        Поки нічого. Склад, майстерню, будинки чи землю купують у Господарстві порту, а
        управителя наймають у таверні.
      </p>
    )
  return (
    <>
      <ul className="flex flex-col gap-2">
        {ports.map((portId) => (
          <PortEntry key={portId} game={game} portId={portId} />
        ))}
      </ul>
      <p className="font-sans text-xs text-stone-500">
        Купувати, розширювати й давати накази можна в Господарстві порту.
      </p>
    </>
  )
}

const ENTRY = 'rounded-md border border-amber-900/25 bg-[#fbf5e4]/70 px-3 py-2 font-sans text-sm'

const PortEntry = ({ game, portId }: { game: GameState; portId: PortId }) => {
  const { estate, day } = game
  const holding = holdingIn(estate, portId)
  const warehouse = warehouseIn(estate, portId)
  const steward = estate.stewards?.[portId]
  return (
    <li className={ENTRY}>
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-serif font-semibold text-stone-900">{PORTS[portId].name}</span>
        {holding.till > 0 && (
          <span className="text-xs whitespace-nowrap text-stone-600 tabular-nums">
            у касі <span className={GAIN_TEXT}>{formatDucats(holding.till)}</span>
          </span>
        )}
      </p>
      <ul className="mt-1 flex flex-col gap-1.5">
        {warehouse && (
          <Line icon={<CaskIcon className="h-5 w-5" />}>
            <span className="font-medium">Склад</span>, рівень {warehouseLevelIn(estate, portId)}:{' '}
            <span className="tabular-nums">
              {formatAmount(totalUnits(warehouse))}/
              {formatAmount(warehouseCapacityIn(estate, portId))}
            </span>
            <StoredGoods cargo={warehouse} />
          </Line>
        )}
        {workshopsOwnedIn(estate, portId).map((workshopId) => {
          const workshop = ownedWorkshop(estate, workshopId)
          const stock = warehouse ?? EMPTY_CARGO
          const opened = openedIn(estate, workshopId)
          const room = freeWarehouseSpace(stock, warehouseCapacityIn(estate, portId))
          const made = dailyOutput(workshop, stock, opened, room)
          const missing = missingInputs(workshop, stock, opened)
          const doneDay = rebuildDoneDay(estate, workshopId)
          return (
            <Line key={workshopId} icon={<WorkshopIcon workshopId={workshopId} className="h-5 w-5" />}>
              <span className="font-medium">{WORKSHOPS[workshopId].name}</span>, рівень{' '}
              {workshopLevelOf(estate, workshopId)}:{' '}
              {made > 0 ? (
                <>
                  {GOODS[workshop.output].name.toLowerCase()}, {formatAmount(made)} на день, сировини на {formatDays(daysOfInputLeft(workshop, stock, opened))}
                </>
              ) : (
                <span className={LOSS_TEXT}>
                  {missing.length > 0
                    ? `стоїть, бракує: ${missing.map((goodId) => GOODS[goodId].name.toLowerCase()).join(', ')}`
                    : 'стоїть, склад повний'}
                </span>
              )}
              {doneDay !== undefined && (
                <span className="block text-xs text-stone-500">
                  Перебудова до дня {doneDay} (ще {formatDays(Math.max(0, doneDay - day))})
                </span>
              )}
            </Line>
          )
        })}
        {holding.houses > 0 && (
          <Line icon={<HouseIcon />}>
            <span className="font-medium">Будинки</span>: {holding.houses}, рента{' '}
            <span className="tabular-nums">
              {formatDucats(holding.houses * rentIn(estate, portId, game.towns))}
            </span>{' '}
            на день
          </Line>
        )}
        {holding.hasManor && (
          <Line icon={<GoodIcon goodId={MANORS[portId].good} className="h-5 w-5" />}>
            <span className="font-medium">{MANORS[portId].name}</span>: +{manorYield(portId)}{' '}
            {GOODS[MANORS[portId].good].name.toLowerCase()} на день у склад
          </Line>
        )}
        {steward && (
          <Line icon={<SailorIcon className="h-5 w-5" />}>
            <span className="font-medium">Управитель</span> {steward.name}{' '}
            <Stars skill={steward.skill} />
          </Line>
        )}
      </ul>
    </li>
  )
}

const EMPTY_CARGO = emptyCargo()

/** The goods in a warehouse, as small icons with counts, biggest lots first. */
const StoredGoods = ({ cargo }: { cargo: Cargo }) => {
  const lots = GOOD_IDS.flatMap((goodId) => {
    const quantity = cargo[goodId].quantity
    return quantity > 0 ? [{ goodId, quantity }] : []
  }).sort((a, b) => b.quantity - a.quantity)
  if (lots.length === 0) return <span className="block text-xs text-stone-500">порожній</span>
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
      {lots.map(({ goodId, quantity }) => (
        <span
          key={goodId}
          title={GOODS[goodId].name}
          className="flex items-center gap-0.5 text-xs text-stone-700 tabular-nums"
        >
          <GoodIcon goodId={goodId} className="h-4 w-4" />
          {formatAmount(quantity)}
        </span>
      ))}
    </span>
  )
}

const Line = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <li className="flex items-start gap-2">
    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">{icon}</span>
    <span className="min-w-0 flex-1 text-stone-800">{children}</span>
  </li>
)

/** A gabled town house. */
const HouseIcon = () => (
  <svg
    viewBox="-10 -10 20 20"
    className="h-5 w-5 shrink-0"
    fill="none"
    stroke="#5a3c20"
    strokeWidth="1.4"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M-7 8 V-1 L0 -8 L7 -1 V8 Z" fill="#efe1bd" />
    <path d="M-2 8 V3 H2 V8" />
  </svg>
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
