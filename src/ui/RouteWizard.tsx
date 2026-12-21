import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BUYS_PER_STOP, MAX_ROUTE_STOPS } from '../data/convoys.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import { OPEN_PORT_IDS, PORT_FROM, PORTS, tradedGoods, type PortId } from '../data/ports.ts'
import { REGION_IDS, REGIONS } from '../data/regions.ts'
import { PORT_STATE } from '../data/states.ts'
import type { Convoy, ConvoyRoute, Purchase, RouteStop } from '../engine/convoys.ts'
import { buyCost, pricingAt } from '../engine/market.ts'
import type { GameState } from '../state/game.ts'
import { formatDays } from './format.ts'
import { GoodIcon } from './GoodIcon.tsx'
import { StoreIcon } from './GoodCard.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { defaultMaxPrice, repeatsNeighbour, stopDuties } from './routeText.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

const STEPS = [
  { full: 'Куди плавати', short: 'Порти' },
  { full: 'Що робити в портах', short: 'Товари' },
  { full: 'Підсумок', short: 'Підсумок' },
] as const

/** «до Лісабона»: the port's name in the genitive, as the tavern says «моряки з Лісабона». */
const toPort = (port: PortId): string => `до ${PORT_FROM[port].replace(/^(з|із|зі) /, '')}`

type Step = 0 | 1 | 2

const MARGIN_STEP = 0.05
const MAX_MARGIN = 1

type SeenPrices = { price: (goodId: GoodId) => number; note: string }

/** What the player knows of a port's prices: today's when docked there, else his last look. */
const seenPrices = (game: GameState, portId: PortId): SeenPrices | undefined => {
  const isHere = game.location.kind === 'port' && game.location.portId === portId
  const sighting = game.seenMarkets[portId]
  const stocks = isHere ? game.market[portId] : sighting?.stocks
  if (!stocks) return undefined
  const daysAgo = isHere || !sighting ? 0 : game.day - sighting.day
  return {
    price: (goodId) => Math.round(buyCost(goodId, stocks[goodId], 1, pricingAt(portId, goodId))),
    note: isHere
      ? 'ціни сьогоднішні'
      : daysAgo === 0
        ? 'ціни бачив сьогодні'
        : `ціни бачив ${formatDays(daysAgo)} тому`,
  }
}

type RouteWizardProps = {
  game: GameState
  convoy: Convoy
  onSave: (route: ConvoyRoute) => void
  onClose: () => void
}

/**
 * A convoy's route, set in three steps in a window of its own: the ports in
 * order, what to do in each, then when to sell and the whole order read back.
 */
export const RouteWizard = ({ game, convoy, onSave, onClose }: RouteWizardProps) => {
  const [step, setStep] = useState<Step>(0)
  // A new route starts where the ship lies.
  const [stops, setStops] = useState<readonly RouteStop[]>(
    convoy.route?.stops ?? (convoy.port ? [{ port: convoy.port }] : []),
  )
  const [sellMargin, setSellMargin] = useState(convoy.route?.sellMargin ?? 0.1)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [onClose])

  const hasPorts = stops.length >= 2 && !repeatsNeighbour(stops)
  const canGo = (target: Step): boolean => target === 0 || hasPorts
  const warehouses = (port: PortId) => game.estate.warehouses[port] !== undefined

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-stone-950/55 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Маршрут для «${convoy.name}»`}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-3xl flex-col bg-[#f4e9cc] font-sans text-stone-800 shadow-2xl shadow-black/60 sm:h-auto sm:max-h-full sm:rounded-md sm:border-4 sm:border-double sm:border-amber-900/70"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-amber-900/30 px-3 py-2 sm:px-5 short:py-1">
          <h2 className="min-w-0 flex-1 truncate font-serif text-lg font-semibold text-stone-900 sm:text-xl">
            Маршрут для «{convoy.name}»
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити без змін"
            className="flex h-11 w-11 shrink-0 items-center justify-center text-2xl leading-none text-stone-500 hover:text-stone-900"
          >
            ×
          </button>
        </header>
        <StepBar step={step} canGo={canGo} onStep={setStep} />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-5">
          {step === 0 && <PortsStep game={game} stops={stops} onStops={setStops} />}
          {step === 1 && (
            <DutiesStep game={game} stops={stops} hasWarehouse={warehouses} onStops={setStops} />
          )}
          {step === 2 && (
            <SummaryStep stops={stops} sellMargin={sellMargin} onMargin={setSellMargin} />
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-amber-900/30 px-3 py-2.5 sm:px-5 short:py-1.5">
          <button
            type="button"
            onClick={() => (step === 0 ? onClose() : setStep((step - 1) as Step))}
            className={`min-h-11 whitespace-nowrap ${INK_BUTTON}`}
          >
            {step === 0 ? 'Скасувати' : '← Назад'}
          </button>
          {step < 2 ? (
            <button
              type="button"
              disabled={!hasPorts}
              onClick={() => setStep((step + 1) as Step)}
              className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
            >
              Далі →
            </button>
          ) : (
            <button
              type="button"
              disabled={!hasPorts}
              onClick={() => onSave({ stops, sellMargin })}
              className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
            >
              Віддати наказ
            </button>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  )
}

const StepBar = ({
  step,
  canGo,
  onStep,
}: {
  step: Step
  canGo: (step: Step) => boolean
  onStep: (step: Step) => void
}) => (
  <ol className="flex shrink-0 gap-1 border-b border-amber-900/20 px-3 py-2 sm:px-5">
    {STEPS.map((label, index) => {
      const target = index as Step
      const isNow = target === step
      const isDone = target < step
      return (
        <li key={label.full} className="min-w-0 flex-1">
          <button
            type="button"
            disabled={!canGo(target)}
            onClick={() => onStep(target)}
            aria-current={isNow ? 'step' : undefined}
            className={`flex min-h-11 w-full items-center gap-2 rounded px-2 text-left text-sm disabled:opacity-40 ${isNow ? 'bg-amber-900/10 font-semibold text-stone-900' : 'text-stone-600 hover:bg-amber-900/5'}`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${isNow ? 'border-amber-950 bg-[#5a3a1c] text-amber-100' : isDone ? 'border-amber-900/60 bg-amber-100 text-amber-900' : 'border-amber-900/40'}`}
            >
              {isDone ? '✓' : index + 1}
            </span>
            <span className="truncate sm:hidden">{label.short}</span>
            <span className="hidden truncate sm:inline">{label.full}</span>
          </button>
        </li>
      )
    })}
  </ol>
)

const Arms = ({ port, className = 'h-7 w-7' }: { port: PortId; className?: string }) => (
  <svg viewBox="-14 -14 28 28" className={`${className} shrink-0`} aria-hidden="true">
    <CoatOfArms stateId={PORT_STATE[port]} x={0} y={0} size={24} />
  </svg>
)

const Hint = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-stone-600">{children}</p>
)

/** Step 1: tap ports one after another; the chain above shows the round the captain will sail. */
const PortsStep = ({
  game,
  stops,
  onStops,
}: {
  game: GameState
  stops: readonly RouteStop[]
  onStops: (stops: readonly RouteStop[]) => void
}) => {
  const last = stops[stops.length - 1]?.port
  const isFull = stops.length >= MAX_ROUTE_STOPS
  const add = (port: PortId) => onStops([...stops, { port }])
  const remove = (index: number) => onStops(stops.filter((_, i) => i !== index))
  const move = (index: number, by: -1 | 1) => {
    const next = [...stops]
    const other = index + by
    const a = next[index]
    const b = next[other]
    if (!a || !b) return
    next[index] = b
    next[other] = a
    onStops(next)
  }
  const regions = REGION_IDS.map((region) => ({
    region,
    ports: OPEN_PORT_IDS.filter((port) => PORTS[port].region === region),
  })).filter(({ ports }) => ports.length > 0)
  return (
    <>
      <Hint>
        Натискай порти по черзі, від 2 до {MAX_ROUTE_STOPS}. Капітан ходитиме по колу: з
        останнього порту знову в перший.
      </Hint>
      <section className="flex flex-col gap-1.5 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-2">
        <h3 className="px-1 text-xs tracking-wide text-stone-500 uppercase">Маршрут</h3>
        {stops.length === 0 ? (
          <p className="px-1 py-2 text-sm text-stone-500">Ще порожньо: обери перший порт нижче.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {stops.map((stop, index) => (
              <li
                key={`${stop.port}-${index}`}
                className="flex items-center gap-2 rounded border border-amber-900/20 bg-[#f4e9cc]/60 py-1 pr-1 pl-2"
              >
                <Arms port={stop.port} />
                <span className="min-w-0 flex-1 truncate font-serif text-base font-semibold text-stone-900">
                  {PORTS[stop.port].name}
                </span>
                <IconButton
                  label={`${PORTS[stop.port].name} раніше`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </IconButton>
                <IconButton
                  label={`${PORTS[stop.port].name} пізніше`}
                  disabled={index === stops.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </IconButton>
                <IconButton label={`Прибрати ${PORTS[stop.port].name}`} onClick={() => remove(index)}>
                  ✕
                </IconButton>
              </li>
            ))}
            {stops.length >= 2 && stops[0] && (
              <li className="px-2 text-sm text-stone-600">
                ↺ і знову {toPort(stops[0].port)}
              </li>
            )}
          </ol>
        )}
        {stops.length === 1 && (
          <p className="px-1 text-sm text-stone-600">Обери ще хоча б один порт.</p>
        )}
        {repeatsNeighbour(stops) && (
          <p className={`px-1 text-sm ${LOSS_TEXT}`}>
            Один порт двічі поспіль не можна: капітанові нічого возити з порту в той самий порт.
            Перестав порти стрілками або прибери зайвий.
          </p>
        )}
      </section>
      {regions.map(({ region, ports }) => (
        <section key={region} className="flex flex-col gap-1.5">
          {regions.length > 1 && (
            <h3 className="text-xs tracking-wide text-stone-500 uppercase">
              {REGIONS[region].name}
            </h3>
          )}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {ports.map((port) => {
              const order = stops.flatMap((stop, i) => (stop.port === port ? [i + 1] : []))
              const isSame = port === last
              const hasStore = game.estate.warehouses[port] !== undefined
              return (
                <button
                  key={port}
                  type="button"
                  disabled={isFull || isSame}
                  onClick={() => add(port)}
                  title={isSame ? 'Щойно обраний: спершу інший порт' : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded border px-2 py-1 text-left text-sm disabled:opacity-45 ${order.length > 0 ? 'border-amber-900/70 bg-amber-100' : 'border-amber-900/30 bg-[#fbf5e4] hover:bg-amber-50'}`}
                >
                  <Arms port={port} className="h-6 w-6" />
                  <span className="min-w-0 flex-1 truncate">{PORTS[port].name}</span>
                  {hasStore && <StoreIcon className="h-4 w-4 shrink-0 text-stone-500" />}
                  {order.length > 0 && (
                    <span className="shrink-0 rounded-full bg-[#5a3a1c] px-1.5 text-xs font-semibold text-amber-100 tabular-nums">
                      {order.join(',')}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      <p className="flex items-center gap-1.5 text-xs text-stone-500">
        <StoreIcon className="h-4 w-4" /> твій склад: там капітан може брати й здавати товар.
      </p>
    </>
  )
}

const IconButton = ({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center ${INK_BUTTON} px-0`}
  >
    {children}
  </button>
)

/** Step 2: in each port, what to buy and at most for how much, and what to take or leave in store. */
const DutiesStep = ({
  game,
  stops,
  hasWarehouse,
  onStops,
}: {
  game: GameState
  stops: readonly RouteStop[]
  hasWarehouse: (port: PortId) => boolean
  onStops: (stops: readonly RouteStop[]) => void
}) => {
  const change = (index: number, stop: RouteStop) =>
    onStops(stops.map((other, i) => (i === index ? stop : other)))
  return (
    <>
      <Hint>
        У кожному порту капітан спершу продає вантаж, якщо ціна вигідна. Тут скажи, що йому
        купити далі. Можна нічого: тоді він лише продає.
      </Hint>
      {stops.map((stop, index) => (
        <StopCard
          key={`${stop.port}-${index}`}
          game={game}
          stop={stop}
          hasWarehouse={hasWarehouse(stop.port)}
          onChange={(next) => change(index, next)}
        />
      ))}
    </>
  )
}

const without = (stop: RouteStop, key: 'buys' | 'load' | 'unload'): RouteStop => {
  const { buys, load, unload, ...rest } = stop
  return {
    ...rest,
    ...(key !== 'buys' && buys && buys.length > 0 && { buys }),
    ...(key !== 'load' && load && { load }),
    ...(key !== 'unload' && unload && { unload }),
  }
}

/** Picks a good to buy here, or drops it if picked; past the limit the oldest pick gives way. */
const toggledBuy = (stop: RouteStop, purchase: Purchase): RouteStop => {
  const buys = stop.buys ?? []
  if (buys.some(({ good }) => good === purchase.good)) {
    const rest = buys.filter(({ good }) => good !== purchase.good)
    return rest.length > 0 ? { ...stop, buys: rest } : without(stop, 'buys')
  }
  return { ...stop, buys: [...buys, purchase].slice(-BUYS_PER_STOP) }
}

const withPrice = (stop: RouteStop, goodId: GoodId, maxPrice: number): RouteStop => ({
  ...stop,
  buys: (stop.buys ?? []).map((each) => (each.good === goodId ? { ...each, maxPrice } : each)),
})

const StopCard = ({
  game,
  stop,
  hasWarehouse,
  onChange,
}: {
  game: GameState
  stop: RouteStop
  hasWarehouse: boolean
  onChange: (stop: RouteStop) => void
}) => {
  const seen = seenPrices(game, stop.port)
  const goods = tradedGoods(stop.port)
  const buys = stop.buys ?? []
  return (
    <article className="flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <header className="flex items-center gap-2">
        <Arms port={stop.port} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-serif text-lg font-semibold text-stone-900">
            {PORTS[stop.port].name}
          </h3>
          <p className="truncate text-xs text-stone-500">
            {seen ? seen.note : 'ціни тут ще не бачив'}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-1.5">
        <h4 className="text-sm font-semibold text-stone-800">
          Купити тут{' '}
          <span className="font-normal text-stone-500">
            · до {BUYS_PER_STOP} товарів, трюм ділиться між ними
          </span>
        </h4>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          <GoodChoice
            isOn={buys.length === 0}
            label="Нічого"
            onClick={() => onChange(without(stop, 'buys'))}
          />
          {goods.map((goodId) => (
            <GoodChoice
              key={goodId}
              goodId={goodId}
              isOn={buys.some(({ good }) => good === goodId)}
              label={GOODS[goodId].name}
              sub={seen ? `по ${seen.price(goodId)}` : undefined}
              onClick={() =>
                onChange(
                  toggledBuy(stop, {
                    good: goodId,
                    maxPrice: seen ? seen.price(goodId) : defaultMaxPrice(goodId),
                  }),
                )
              }
            />
          ))}
        </div>
        {buys.map((buy, index) => (
          <PriceCap
            key={buy.good}
            order={index + 1}
            buy={buy}
            seen={seen?.price(buy.good)}
            onPrice={(price) => onChange(withPrice(stop, buy.good, price))}
          />
        ))}
      </div>

      {hasWarehouse && (
        <>
          <StoreChoice
            title="Взяти зі свого складу"
            value={stop.load}
            onChange={(good) =>
              onChange(good ? { ...without(stop, 'load'), load: good } : without(stop, 'load'))
            }
          />
          <StoreChoice
            title="Здати на свій склад"
            value={stop.unload}
            onChange={(good) =>
              onChange(
                good ? { ...without(stop, 'unload'), unload: good } : without(stop, 'unload'),
              )
            }
          />
        </>
      )}
      <p className="rounded border-l-4 border-amber-900/40 bg-amber-900/5 px-2 py-1 text-sm text-stone-700">
        Тут {stopDuties(stop)}.
      </p>
    </article>
  )
}

/** The dearest a captain may pay for one good, with steps of a twentieth of its usual price. */
const PriceCap = ({
  order,
  buy,
  seen,
  onPrice,
}: {
  order: number
  buy: Purchase
  seen: number | undefined
  onPrice: (price: number) => void
}) => {
  const step = Math.max(1, Math.round(GOODS[buy.good].basePrice / 20))
  return (
    <div className="flex flex-wrap items-center gap-2 rounded bg-amber-900/5 p-2">
      <span className="text-sm text-stone-800">
        {order}. {GOODS[buy.good].name}: не дорожче
      </span>
      <span className="flex items-center gap-1">
        <IconButton label="Дешевше" onClick={() => onPrice(Math.max(1, buy.maxPrice - step))}>
          −
        </IconButton>
        <input
          className="h-10 w-16 rounded border border-amber-900/40 bg-[#fbf5e4] px-2 text-center text-base font-semibold tabular-nums"
          inputMode="numeric"
          aria-label={`Найвища ціна: ${GOODS[buy.good].name}`}
          value={buy.maxPrice}
          onChange={(event) => {
            const value = Number(event.target.value)
            if (Number.isFinite(value) && value > 0) onPrice(Math.round(value))
          }}
        />
        <IconButton label="Дорожче" onClick={() => onPrice(buy.maxPrice + step)}>
          +
        </IconButton>
      </span>
      <span className="w-full text-xs text-stone-500">
        Звичайна ціна {GOODS[buy.good].basePrice}
        {seen !== undefined ? `, ти бачив тут ${seen}` : ''}. Дорожче капітан не купуватиме.
      </span>
    </div>
  )
}

const GoodChoice = ({
  goodId,
  isOn,
  label,
  sub,
  onClick,
}: {
  goodId?: GoodId
  isOn: boolean
  label: string
  sub?: string | undefined
  onClick: () => void
}) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded border px-1 py-1 text-center text-xs leading-tight ${isOn ? 'border-amber-950 bg-amber-100 font-semibold ring-2 ring-amber-900/40' : 'border-amber-900/30 bg-[#fbf5e4] hover:bg-amber-50'}`}
  >
    {goodId && <GoodIcon goodId={goodId} className="h-8 w-8" />}
    <span className="w-full truncate">{label}</span>
    {sub && <span className="text-stone-500 tabular-nums">{sub}</span>}
  </button>
)

/** One good from or into the player's own warehouse, or none. */
const StoreChoice = ({
  title,
  value,
  onChange,
}: {
  title: string
  value: GoodId | undefined
  onChange: (good: GoodId | undefined) => void
}) => (
  <label className="flex flex-wrap items-center gap-2 text-sm text-stone-800">
    <StoreIcon className="h-5 w-5 text-stone-600" />
    <span className="font-semibold">{title}</span>
    <select
      className="min-h-11 min-w-0 flex-1 rounded border border-amber-900/40 bg-[#fbf5e4] px-2 text-sm text-stone-900"
      value={value ?? ''}
      onChange={(event) => onChange((event.target.value || undefined) as GoodId | undefined)}
    >
      <option value="">нічого</option>
      {GOOD_IDS.map((goodId) => (
        <option key={goodId} value={goodId}>
          {GOODS[goodId].name}
        </option>
      ))}
    </select>
  </label>
)

/** Step 3: how much over his buying price the captain must get, and the whole order read back. */
const SummaryStep = ({
  stops,
  sellMargin,
  onMargin,
}: {
  stops: readonly RouteStop[]
  sellMargin: number
  onMargin: (margin: number) => void
}) => {
  const percent = Math.round(sellMargin * 100)
  const example = 40
  const set = (value: number) =>
    onMargin(Math.round(Math.min(MAX_MARGIN, Math.max(0, value)) * 100) / 100)
  return (
    <>
      <section className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3">
        <h3 className="text-sm font-semibold text-stone-800">Коли продавати</h3>
        <div className="flex items-center gap-2">
          <IconButton label="Менша націнка" onClick={() => set(sellMargin - MARGIN_STEP)}>
            −
          </IconButton>
          <input
            type="range"
            min={0}
            max={MAX_MARGIN * 100}
            step={MARGIN_STEP * 100}
            value={percent}
            aria-label="Націнка"
            onChange={(event) => set(Number(event.target.value) / 100)}
            className="h-11 min-w-0 flex-1 accent-[#5a3a1c]"
          />
          <IconButton label="Більша націнка" onClick={() => set(sellMargin + MARGIN_STEP)}>
            +
          </IconButton>
          <span className="w-14 shrink-0 text-right text-lg font-bold tabular-nums">+{percent}%</span>
        </div>
        <p className="text-sm text-stone-700">
          Капітан продає, лише коли заробить щонайменше {percent}%. Купив по {example}, то продасть
          не дешевше {Math.round(example * (1 + sellMargin))}. Більша націнка дає більший прибуток,
          але вантаж частіше їздить непроданим.
        </p>
      </section>
      <section className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3">
        <h3 className="text-sm font-semibold text-stone-800">Наказ капітанові</h3>
        <ol className="flex flex-col gap-2">
          {stops.map((stop, index) => (
            <li key={`${stop.port}-${index}`} className="flex items-start gap-2 text-sm">
              <Arms port={stop.port} className="h-6 w-6" />
              <span>
                <span className="font-semibold text-stone-900">{PORTS[stop.port].name}</span>
                <span className="text-stone-700">: {stopDuties(stop)}.</span>
              </span>
            </li>
          ))}
          {stops[0] && (
            <li className="pl-8 text-sm text-stone-600">
              ↺ Потім знову {toPort(stops[0].port)}, і так по колу.
            </li>
          )}
        </ol>
        <p className="text-xs text-stone-500">Наказ дійде листом, де б корабель не був.</p>
      </section>
    </>
  )
}
