import { useState } from 'react'
import { GOODS, type GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import {
  STEWARD_BANK_FEE,
  STEWARD_COMMISSION,
  STEWARD_SELL_LIMIT,
  STEWARDS,
  type StewardSkill,
} from '../data/stewards.ts'
import {
  goodsToManage,
  hasSomethingToManage,
  stewardAdvance,
  stewardIn,
  stewardInTavern,
  stewardSellLimit,
  unitBuyPrice,
  unitSellPrice,
  type Deal,
  type StandingOrder,
  type Steward,
} from '../engine/stewards.ts'
import type { GameState } from '../state/game.ts'
import { MASTER_CRAFT_BONUS, hasSkill } from '../engine/career.ts'
import { formatAmount, formatDucats } from './format.ts'

const percent = (share: number): string => `${Math.round(share * 100)}%`
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { INK_BUTTON, INK_INPUT, SEAL_BUTTON } from './theme.ts'

/** The chosen order, in the walnut of the map's frame. */
const MODE_ACTIVE =
  'rounded border border-amber-950 bg-[#5a3a1c] px-3 py-1 text-sm font-medium text-amber-50 shadow-sm'

/** What the player can tell a steward. */
export type StewardActions = {
  hire: () => void
  dismiss: () => void
  setOrder: (goodId: GoodId, order: StandingOrder | undefined) => void
  setToBank: (toBank: boolean) => void
}

const CARD = 'rounded-md border border-amber-900/30 bg-[#fbf5e4]/70 p-3 shadow-sm'

/** One to three filled stars, in walnut ink. */
export const Stars = ({ skill }: { skill: StewardSkill }) => (
  <span className="tracking-tight text-[#8a5a2e]" aria-label={`вміння ${skill} з 3`}>
    {'★'.repeat(skill)}
    <span className="text-stone-300">{'★'.repeat(3 - skill)}</span>
  </span>
)

/** A steward with a ledger under his arm. */
const StewardIcon = () => (
  <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
    <circle cx="24" cy="14" r="7" fill="#e9d3a4" stroke="#3f2a16" strokeWidth="1.5" />
    <path d="M17 11 Q24 3 31 11 Z" fill="#3f2a16" />
    <path
      d="M11 44 Q12 25 24 24 Q36 25 37 44 Z"
      fill="#5a3a1c"
      stroke="#3f2a16"
      strokeWidth="1.5"
    />
    <rect
      x="27"
      y="29"
      width="10"
      height="12"
      rx="1"
      fill="#efe1bd"
      stroke="#3f2a16"
      strokeWidth="1.2"
    />
    <path d="M29 33 H35 M29 36 H35" stroke="#8a5a2e" strokeWidth="1" />
  </svg>
)

const skillLine = (skill: StewardSkill): string => {
  const { title, wage, skim } = STEWARDS[skill]
  return `${title}, ${formatAmount(wage)} дук. на день${skim > 0 ? `, прилипає до рук ${percent(skim)}` : ', чесний'}`
}

type TavernStewardProps = { game: GameState; portId: PortId; onHire: () => void }

/** The steward looking for a post in this tavern today, for the tavern's tables. */
export const TavernSteward = ({ game, portId, onHire }: TavernStewardProps) => {
  const candidate = stewardInTavern(portId, game.day)
  // Once a steward serves in this town, nobody else is looking for his post here.
  if (!candidate || stewardIn(game.estate, portId)) return null
  const canManage = hasSomethingToManage(game.estate, portId)
  const advance = stewardAdvance(candidate.skill)
  return (
    <article className={`${CARD} flex flex-col gap-2`}>
      <div className="flex items-start gap-3">
        <StewardIcon />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="font-serif text-lg font-semibold text-stone-900">
            Управитель шукає місце
          </h3>
          <p className="text-sm text-stone-700">
            {candidate.name} <Stars skill={candidate.skill} />
          </p>
          <p className="text-sm text-stone-600">{skillLine(candidate.skill)}.</p>
          <p className="text-xs text-stone-500">
            Сам купуватиме сировину, продаватиме вироби (до {STEWARD_SELL_LIMIT} од. на день або
            скільки зробить майстерня, бере{' '}
            {percent(game.estate.perks?.commission ?? STEWARD_COMMISSION)} з продажів), збиратиме
            оренду й відсилатиме гроші в банк, поки ти в морі.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-amber-900/20 pt-2">
        {!canManage && (
          <p className="mr-auto text-sm text-stone-500">
            Йому нічим керувати: купи тут склад або дім.
          </p>
        )}
        <button
          type="button"
          onClick={onHire}
          disabled={!canManage || game.player.gold < advance}
          className={`${SEAL_BUTTON} flex items-center gap-2 whitespace-nowrap`}
        >
          Найняти <Coin /> {formatAmount(advance)}
        </button>
      </div>
    </article>
  )
}

const dealsText = (deals: readonly Deal[]): string =>
  deals
    .map((deal) => `${GOODS[deal.goodId].name.toLowerCase()} ${formatAmount(deal.units)}`)
    .join(', ')

const reportText = (steward: Steward, today: number): string => {
  const last = steward.last
  if (!last) return 'Ще не працював: почне з наступного дня.'
  const when = last.day === today ? 'Сьогодні' : `День ${last.day}`
  const parts = [
    last.sold.length > 0 &&
      `продав ${dealsText(last.sold)} за ${formatDucats(last.sold.reduce((s, d) => s + d.ducats, 0))}`,
    last.bought.length > 0 &&
      `купив ${dealsText(last.bought)} за ${formatDucats(last.bought.reduce((s, d) => s + d.ducats, 0))}`,
    last.sent > 0 && `відіслав у банк ${formatDucats(last.sent)}`,
  ].filter(Boolean)
  return `${when}: ${parts.length > 0 ? parts.join('; ') : 'угод не було'}. Платня ${formatDucats(last.wage)}.`
}

type StewardSectionProps = { game: GameState; portId: PortId; actions: StewardActions }

/** The steward of this town: his report, his orders, and where the money goes. */
export const StewardSection = ({ game, portId, actions }: StewardSectionProps) => {
  const steward = stewardIn(game.estate, portId)
  if (!steward) {
    return (
      <section className="flex flex-col gap-2">
        <h3 className="font-serif text-xl font-bold text-stone-900">Управитель</h3>
        <p className="text-sm text-stone-500">
          Управителя наймають у таверні цього порту. Він сидить там не щодня, тож заглядай.
        </p>
      </section>
    )
  }
  const craftBonus = hasSkill(game.career, 'masterCraft') ? MASTER_CRAFT_BONUS : 0
  const goods = [
    ...new Set([
      ...goodsToManage(game.estate, portId),
      ...(Object.keys(steward.orders) as GoodId[]),
    ]),
  ]
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-serif text-xl font-bold text-stone-900">Управитель</h3>
      <article className={`${CARD} flex flex-col gap-2`}>
        <div className="flex items-start gap-3">
          <StewardIcon />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-serif text-lg font-semibold text-stone-900">
              {steward.name} <Stars skill={steward.skill} />
            </p>
            <p className="text-sm text-stone-600">{skillLine(steward.skill)}.</p>
            <p className="text-sm text-stone-700">{reportText(steward, game.day)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-900/20 pt-2">
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={steward.toBank}
              onChange={(event) => actions.setToBank(event.target.checked)}
              className="h-5 w-5 accent-[#5a3a1c]"
            />
            Відсилати гроші в банк (збір {percent(STEWARD_BANK_FEE)})
          </label>
          <button type="button" onClick={actions.dismiss} className={INK_BUTTON}>
            Звільнити
          </button>
        </div>
        <p className="text-xs text-stone-500">
          Крім платні бере {percent(game.estate.perks?.commission ?? STEWARD_COMMISSION)} з
          продажів. Платню бере з міської каси, а коли там порожньо, з твого рахунку в банку. Без
          грошей піде.
        </p>
      </article>
      {goods.length === 0 ? (
        <p className="text-sm text-stone-500">
          На складі порожньо: коли тут буде товар, можна дати накази.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {goods.map((goodId) => (
            <OrderCard
              key={goodId}
              goodId={goodId}
              order={steward.orders[goodId]}
              buyPrice={unitBuyPrice(game.market, portId, goodId)}
              sellPrice={unitSellPrice(game.market, portId, goodId)}
              sellLimit={stewardSellLimit(game.estate, portId, goodId, craftBonus)}
              onChange={(order) => actions.setOrder(goodId, order)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

type OrderCardProps = {
  goodId: GoodId
  order: StandingOrder | undefined
  buyPrice: number
  sellPrice: number
  sellLimit: number
  onChange: (order: StandingOrder | undefined) => void
}

const MODES = [
  ['none', 'Не чіпати'],
  ['buy', 'Купувати'],
  ['sell', 'Продавати'],
] as const

/** One good's standing order: leave it, keep it stocked, or sell the surplus. */
const OrderCard = ({ goodId, order, buyPrice, sellPrice, sellLimit, onChange }: OrderCardProps) => {
  const mode = order?.mode ?? 'none'
  const pick = (next: (typeof MODES)[number][0]) => {
    if (next === 'none') onChange(undefined)
    else if (next !== mode) {
      onChange({
        mode: next,
        price: next === 'buy' ? buyPrice : sellPrice,
        keep: next === 'buy' ? 50 : 0,
      })
    }
  }
  return (
    <article className={`${CARD} flex flex-col gap-2`}>
      <div className="flex items-center gap-2">
        <GoodIcon goodId={goodId} className="h-9 w-9 shrink-0" />
        <h4 className="mr-auto font-serif text-lg font-bold text-stone-900">
          {GOODS[goodId].name}
        </h4>
        <span className="text-xs text-stone-500 tabular-nums">
          купити {formatAmount(buyPrice)} · продати {formatAmount(sellPrice)}
        </span>
      </div>
      <div
        className="grid grid-cols-3 gap-1"
        role="radiogroup"
        aria-label={`Наказ: ${GOODS[goodId].name}`}
      >
        {MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => pick(value)}
            className={`${mode === value ? MODE_ACTIVE : INK_BUTTON} px-1! whitespace-nowrap`}
          >
            {label}
          </button>
        ))}
      </div>
      {order && <OrderFields key={order.mode} order={order} onChange={onChange} />}
      {order && (
        <p className="text-xs text-stone-500">
          {order.mode === 'sell'
            ? `Щодня продає все понад ${formatAmount(order.keep)} од., до ${formatAmount(sellLimit)} од. на день, поки ціна «продати» не нижча за ${formatAmount(order.price)}.`
            : `Щодня докуповує до ${formatAmount(order.keep)} од., поки ціна «купити» не вища за ${formatAmount(order.price)}.`}
        </p>
      )}
    </article>
  )
}

const OrderFields = ({
  order,
  onChange,
}: {
  order: StandingOrder
  onChange: (order: StandingOrder) => void
}) => {
  const [price, setPrice] = useState(String(order.price))
  const [keep, setKeep] = useState(String(order.keep))
  // Saved as typed, so an order is never lost when the panel closes before the field blurs.
  const commit = (nextPriceText: string, nextKeepText: string) => {
    if (nextPriceText.trim() === '' || nextKeepText.trim() === '') return
    const nextPrice = Number(nextPriceText)
    const nextKeep = Number(nextKeepText)
    if (!Number.isFinite(nextPrice) || !Number.isFinite(nextKeep)) return
    onChange({ ...order, price: nextPrice, keep: nextKeep })
  }
  const isBuy = order.mode === 'buy'
  return (
    <div className="grid grid-cols-2 gap-2 text-sm text-stone-600">
      <label className="flex flex-col gap-1">
        {isBuy ? 'Не дорожче за' : 'Не дешевше за'}
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={price}
          onChange={(event) => {
            setPrice(event.target.value)
            commit(event.target.value, keep)
          }}
          className={`h-9 ${INK_INPUT}`}
        />
      </label>
      <label className="flex flex-col gap-1">
        {isBuy ? 'Тримати на складі' : 'Не продавати останні'}
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={keep}
          onChange={(event) => {
            setKeep(event.target.value)
            commit(price, event.target.value)
          }}
          className={`h-9 ${INK_INPUT}`}
        />
      </label>
    </div>
  )
}
