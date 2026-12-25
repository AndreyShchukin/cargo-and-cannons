import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import {
  WORKSHOPS,
  WAREHOUSE_CAPACITY,
  WAREHOUSE_LEVELS,
  WAREHOUSE_UPKEEP_PER_LEVEL,
  MAX_WORKSHOP_LEVEL,
  warehouseLevel,
  rebuildPrice,
  workshopAtLevel,
  workshopGoods,
  workshopLevel,
  workshopsIn,
  type Workshop,
  type WorkshopId,
} from '../data/workshops.ts'
import {
  dailyOutput,
  daysOfInputLeft,
  freeWarehouseSpace,
  missingInputs,
  nextWarehousePrice,
  openedIn,
  ownedWorkshop,
  ownsWorkshop,
  rebuildDoneDay,
  workshopLevelOf,
  warehouseLevelIn,
  paybackDays,
  warehouseCapacityIn,
  warehouseIn,
  workshopBar,
  type OpenedInputs,
} from '../engine/production.ts'
import { freeHoldSpace, totalUnits, type Cargo, type Player } from '../engine/trade.ts'
import type { PortId } from '../data/ports.ts'
import { levelOf } from '../engine/career.ts'
import { FRIENDLY_FROM } from '../engine/reputation.ts'
import type { GameState } from '../state/game.ts'
import {
  BUY_BUTTON,
  SELL_BUTTON,
  SEAL_BUTTON,
  INK_BUTTON,
  INK_INPUT,
  GAIN_TEXT,
  LOSS_TEXT,
} from './theme.ts'
import { clockText, hourOf } from './dayTime.ts'
import { formatAmount, formatDays, formatRatio } from './format.ts'
import { Barrel, Coin, Crates, GoodIcon } from './GoodIcon.tsx'
import { HousesSection, LandSection } from './PropertySection.tsx'
import { StewardSection, type StewardActions } from './StewardSection.tsx'
import type { YardState } from './yard/art/town.ts'
import { LandPicture, WorkshopPicture, YardCrop } from './yard/YardArt.tsx'
import { YardHall } from './yard/YardHall.tsx'
import type { YardSpotId } from './yard/yardLayout.ts'
import { yardStateOf } from './yard/yardNotes.ts'

type WorkshopPanelProps = {
  game: GameState
  portId: PortId
  onBuyWorkshop: (workshopId: WorkshopId) => void
  onBuyWarehouse: () => void
  onUpgradeWarehouse: () => void
  onUpgradeWorkshop: (workshopId: WorkshopId) => void
  onBuyHouse: () => void
  onBuyManor: () => void
  onCollectRent: () => void
  stewardActions: StewardActions
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
  /** The place in the yard the player stands at; left out while looking over the whole yard. */
  spot: YardSpotId | undefined
  onSpot: (spot: YardSpotId) => void
  /** Set while the day runs on before the player's eyes. */
  clock?: WorkClock | undefined
}

/** The day ticking by while the player watches the workshop work. */
export type WorkClock = { dayFraction: number; isPaused: boolean; onTogglePause: () => void }

/**
 * The player's holdings in this port: first the painted yard, then the place the player walks up to,
 * a workshop, the warehouse, the houses, the land or the steward's desk.
 */
export const WorkshopPanel = (props: WorkshopPanelProps) => {
  const { game, portId, spot, onSpot, clock } = props
  const fresh = yardStateOf(game, portId)
  // The clock ticks many times a second: the picture is drawn anew only when something in it changed.
  const key = JSON.stringify(fresh)
  const yard = useMemo<YardState>(() => JSON.parse(key), [key])
  return (
    <section className="flex flex-col gap-4 font-sans">
      {clock && <DayRunning day={game.day} clock={clock} />}
      {spot ? (
        <YardPlace {...props} spot={spot} yard={yard} />
      ) : (
        <YardHall
          game={game}
          portId={portId}
          state={yard}
          isPaused={clock?.isPaused ?? false}
          onPick={onSpot}
        />
      )}
    </section>
  )
}

const PICTURE = 'aspect-[36/22] sm:w-80 short:w-56!'

type YardPlaceProps = WorkshopPanelProps & { spot: YardSpotId; yard: YardState }

const YardPlace = (props: YardPlaceProps) => {
  const { game, portId, spot, yard } = props
  switch (spot) {
    case 'warehouse':
      return <WarehousePlace {...props} />
    case 'houses':
      return (
        <HousesSection
          game={game}
          portId={portId}
          picture={<YardCrop state={yard} zone="houses" className={PICTURE} />}
          onBuyHouse={props.onBuyHouse}
          onCollectRent={props.onCollectRent}
        />
      )
    case 'land':
      return (
        <LandSection
          game={game}
          portId={portId}
          picture={<LandPicture portId={portId} isOwned={yard.hasManor} className={PICTURE} />}
          onBuyManor={props.onBuyManor}
        />
      )
    case 'steward':
      return <StewardSection game={game} portId={portId} actions={props.stewardActions} />
    default:
      return <WorkshopPlace {...props} workshopId={spot} />
  }
}

/** One workshop: what it makes and how it stands, and under it its goods in the warehouse. */
const WorkshopPlace = (props: YardPlaceProps & { workshopId: WorkshopId }) => {
  const { game, portId, workshopId, clock } = props
  const warehouse = warehouseIn(game.estate, portId)
  if (!warehouse || !ownsWorkshop(game.estate, workshopId)) {
    return <WorkshopOffer game={game} workshop={WORKSHOPS[workshopId]} onBuy={props.onBuyWorkshop} />
  }
  const workshop = ownedWorkshop(game.estate, workshopId)
  return (
    <>
      <WorkshopStatus
        workshop={workshop}
        level={workshopLevelOf(game.estate, workshopId)}
        rebuildDay={rebuildDoneDay(game.estate, workshopId)}
        today={game.day}
        gold={game.player.gold}
        onUpgrade={props.onUpgradeWorkshop}
        warehouse={warehouse}
        opened={openedIn(game.estate, workshopId)}
        room={freeWarehouseSpace(warehouse, warehouseCapacityIn(game.estate, portId))}
        dayFraction={clock?.dayFraction}
        isPaused={clock?.isPaused ?? true}
      />
      <WarehouseTable
        level={warehouseLevelIn(game.estate, portId)}
        warehouse={warehouse}
        player={game.player}
        goodIds={workshopGoods(workshop)}
        onStore={props.onStore}
        onTake={props.onTake}
      />
    </>
  )
}

const WarehousePlace = (props: YardPlaceProps) => {
  const { game, portId, yard } = props
  const warehouse = warehouseIn(game.estate, portId)
  const picture = <YardCrop state={yard} zone="warehouse" className={PICTURE} />
  if (!warehouse) {
    return <WarehouseOffer gold={game.player.gold} picture={picture} onBuy={props.onBuyWarehouse} />
  }
  return (
    <WarehouseTable
      level={warehouseLevelIn(game.estate, portId)}
      upgrade={{
        price: nextWarehousePrice(game.estate, portId),
        gold: game.player.gold,
        picture,
        onUpgrade: props.onUpgradeWarehouse,
      }}
      warehouse={warehouse}
      player={game.player}
      goodIds={warehouseGoods(workshopsIn(portId), warehouse, game.player)}
      onStore={props.onStore}
      onTake={props.onTake}
    />
  )
}

type WorkshopOfferProps = {
  game: GameState
  workshop: Workshop
  onBuy: (workshopId: WorkshopId) => void
}

const CARD = 'rounded-md border border-amber-900/30 bg-[#fbf5e4]/70 p-3 shadow-sm'

/** What a workshop makes, in pictures: 2 × grain → 1 × brandy. */
const RecipeLine = ({ workshop }: { workshop: Workshop }) => (
  <div className="flex flex-wrap items-center gap-2 text-sm text-stone-700">
    {workshop.inputs.map(({ goodId, perOutput }, index) => (
      <Fragment key={goodId}>
        {index > 0 && <span className="text-lg text-stone-500">+</span>}
        <span className="flex items-center gap-1 font-semibold" title={GOODS[goodId].name}>
          {formatRatio(perOutput)} × <GoodIcon goodId={goodId} className="h-8 w-8" />
        </span>
      </Fragment>
    ))}
    <span className="text-lg text-stone-500">→</span>
    <span className="flex items-center gap-1 font-semibold">
      1 × <GoodIcon goodId={workshop.output} className="h-8 w-8" />
    </span>
    <span className="text-stone-500">до {formatRatio(workshop.outputPerDay)} на день</span>
  </div>
)

const WorkshopOffer = ({ game, workshop, onBuy }: WorkshopOfferProps) => {
  const payback = paybackDays(workshop, game.market[workshop.portId])
  const bar = workshopBar(workshop, game.reputation, levelOf(game.career))
  const canBuy = bar === undefined && game.player.gold >= workshop.price
  return (
    <article className={`${CARD} flex flex-wrap items-center gap-4`}>
      <WorkshopPicture workshopId={workshop.id} isIdle={false} isPaused={false} className={PICTURE} />
      <div className="flex min-w-48 flex-1 flex-col gap-1">
        <h3 className="font-serif text-xl font-bold text-stone-900">{workshop.name}</h3>
        <RecipeLine workshop={workshop} />
        <p className="text-sm text-stone-500">
          {bar === 'not-trusted'
            ? 'Ворожа країна майстерню не продасть. Спершу поправ репутацію.'
            : payback === undefined
              ? 'Якщо купувати й продавати лише тут, не окупиться. Вози сировину й товар кораблем.'
              : `Окупиться приблизно за ${formatDays(payback)}. Склад на ${formatAmount(WAREHOUSE_CAPACITY)} місць у подарунок.`}
        </p>
        {workshop.captainLevel !== undefined && (
          <p className={`text-sm ${bar ? LOSS_TEXT : 'text-stone-600'}`}>
            Потрібні рівень капітана {workshop.captainLevel} і дружба з країною (репутація{' '}
            {FRIENDLY_FROM}).
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onBuy(workshop.id)}
        disabled={!canBuy}
        className={`${SEAL_BUTTON} flex items-center gap-2`}
      >
        Купити за <Coin /> {formatAmount(workshop.price)}
      </button>
    </article>
  )
}

/** A warehouse for sale in a port where the player has none. */
type WarehouseOfferProps = { gold: number; picture: ReactNode; onBuy: () => void }

const WarehouseOffer = ({ gold, picture, onBuy }: WarehouseOfferProps) => {
  const { capacity, price } = WAREHOUSE_LEVELS[0]
  return (
    <article className={`${CARD} flex flex-wrap items-center gap-4`}>
      {picture}
      <div className="flex min-w-48 flex-1 flex-col gap-1">
        <h3 className="font-serif text-xl font-bold text-stone-900">Склад</h3>
        <p className="text-sm text-stone-600">
          {formatAmount(capacity)} місць для будь-якого товару. Тримай тут сировину для майстерні
          або товар до кращої ціни. Утримання {formatAmount(WAREHOUSE_UPKEEP_PER_LEVEL)} дук. на
          день.
        </p>
        <p className="text-sm text-stone-500">
          Потім можна розширити до{' '}
          {WAREHOUSE_LEVELS.slice(1)
            .map((each) => formatAmount(each.capacity))
            .join(' і ')}{' '}
          місць.
        </p>
      </div>
      <button
        type="button"
        onClick={onBuy}
        disabled={gold < price}
        className={`${SEAL_BUTTON} flex items-center gap-2 whitespace-nowrap`}
      >
        Купити за <Coin /> {formatAmount(price)}
      </button>
    </article>
  )
}

/** The day and hour in the workshop, a bar filling towards tomorrow, and a pause. */
const DayRunning = ({ day, clock }: { day: number; clock: WorkClock }) => (
  <div className={`${CARD} flex items-center gap-3`}>
    <button
      type="button"
      onClick={clock.onTogglePause}
      aria-label={clock.isPaused ? 'Пустити час' : 'Зупинити час'}
      title={clock.isPaused ? 'Пустити час' : 'Зупинити час'}
      className={`${INK_BUTTON} w-9 shrink-0 px-0! text-center`}
    >
      {clock.isPaused ? '▶' : '❚❚'}
    </button>
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <p className="text-sm text-stone-700">
        <span className="font-semibold text-stone-900">
          День {day}, {clockText(hourOf(clock.dayFraction))}
        </span>
        <span className="hidden sm:inline">
          {clock.isPaused ? ' · час зупинено' : ' · поки ти тут, час іде'}
        </span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full border border-amber-900/40 bg-[#efe1bd]">
        <div className="h-full bg-[#7a4a22]" style={{ width: `${clock.dayFraction * 100}%` }} />
      </div>
    </div>
  </div>
)

/** The day's output so far, one picture per unit, the newest landing with a hop. */
const OutputRow = ({
  workshop,
  made,
  total,
}: {
  workshop: Workshop
  made: number
  total: number
}) => (
  <div
    className="flex flex-wrap items-center gap-1"
    aria-label={`Сьогодні зроблено ${made} з ${total}`}
  >
    {Array.from({ length: total }, (_, i) => (
      <GoodIcon
        key={i}
        goodId={workshop.output}
        className={`h-6 w-6 transition-opacity ${i < made ? 'workshop-unit-in' : 'opacity-20 grayscale'}`}
      />
    ))}
  </div>
)

type WorkshopStatusProps = {
  workshop: Workshop
  level: number
  /** Day the builders finish, while the workshop is being rebuilt. */
  rebuildDay: number | undefined
  today: number
  gold: number
  onUpgrade: (workshopId: WorkshopId) => void
  warehouse: Cargo
  opened: OpenedInputs
  /** Free places in the warehouse. */
  room: number
  /** How far into the day, while the player watches; undefined when time stands still. */
  dayFraction?: number | undefined
  isPaused: boolean
}

const WorkshopStatus = (props: WorkshopStatusProps) => {
  const { workshop, level, rebuildDay, today: day, gold, onUpgrade } = props
  const { warehouse, opened, room, dayFraction, isPaused } = props
  const today = dailyOutput(workshop, warehouse, opened, room)
  const days = daysOfInputLeft(workshop, warehouse, opened)
  const missing = missingInputs(workshop, warehouse, opened)
    .map((goodId) => GOODS[goodId].name.toLowerCase())
    .join(' і ')
  const isWorking = today > 0
  return (
    <article className={`${CARD} flex flex-col gap-3`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <WorkshopPicture
          workshopId={workshop.id}
          isIdle={!isWorking}
          isPaused={isPaused}
          className={PICTURE}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-serif text-xl font-bold text-stone-900">{workshop.name}</h3>
            <span
              className={`rotate-[-6deg] rounded border-2 px-1.5 text-[0.65rem] font-bold tracking-widest uppercase ${
                isWorking ? `border-[#4f6b2a] ${GAIN_TEXT}` : `border-[#8a3a1e] ${LOSS_TEXT}`
              }`}
            >
              {isWorking ? 'працює' : 'стоїть'}
            </span>
          </div>
          <p className="text-sm text-stone-500">
            Рівень {level} з {MAX_WORKSHOP_LEVEL}
          </p>
          <RecipeLine workshop={workshop} />
          {isWorking && dayFraction !== undefined && (
            <OutputRow workshop={workshop} made={Math.floor(dayFraction * today)} total={today} />
          )}
          <p className="text-sm text-stone-600">
            {isWorking
              ? `За день зробить ${formatAmount(today)}. Сировини вистачить на ${formatDays(days)}.`
              : missing
                ? `Бракує сировини: ${missing}. Привези й вивантаж на склад нижче.`
                : 'Склад повний. Забери готовий товар або розшир склад.'}
          </p>
        </div>
      </div>
      <WorkshopUpgrade
        workshop={workshop}
        level={level}
        rebuildDay={rebuildDay}
        today={day}
        gold={gold}
        onUpgrade={onUpgrade}
      />
    </article>
  )
}

/** The next rebuilding on offer, or the builders at work, under the workshop. */
const WorkshopUpgrade = ({
  workshop,
  level,
  rebuildDay,
  today,
  gold,
  onUpgrade,
}: Omit<WorkshopStatusProps, 'warehouse' | 'opened' | 'room' | 'dayFraction' | 'isPaused'>) => {
  if (rebuildDay !== undefined) {
    const left = Math.max(1, rebuildDay - today)
    return (
      <p className="w-full border-t border-amber-900/20 pt-2 text-sm text-stone-600">
        Будівельники працюють, закінчать за {formatDays(left)} (день {rebuildDay}). Майстерня тим
        часом не стоїть.
      </p>
    )
  }
  if (level >= MAX_WORKSHOP_LEVEL) return null
  const next = workshopLevel(level + 1)
  const better = workshopAtLevel(workshop.id, level + 1)
  const price = rebuildPrice(workshop.id, level + 1)
  const [input] = workshop.inputs
  const [betterInput] = better.inputs
  const isSaving = betterInput.perOutput < input.perOutput
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-amber-900/20 pt-2">
      <p className="text-sm text-stone-600">
        Рівень {level + 1}: до {formatRatio(better.outputPerDay)} на день
        {isSaving &&
          `, сировини ${formatRatio(betterInput.perOutput)} замість ${formatRatio(input.perOutput)}`}
        .
        Будують {formatDays(next.buildDays)}.
      </p>
      <button
        type="button"
        onClick={() => onUpgrade(workshop.id)}
        disabled={gold < price}
        className={`${INK_BUTTON} flex items-center gap-2 whitespace-nowrap`}
      >
        Перебудувати <Coin /> {formatAmount(price)}
      </button>
    </div>
  )
}

/** The workshops' goods first, then anything else in the warehouse or the hold. */
const warehouseGoods = (workshops: Workshop[], warehouse: Cargo, player: Player): GoodId[] => {
  const held = GOOD_IDS.filter(
    (goodId) => warehouse[goodId].quantity > 0 || player.cargo[goodId].quantity > 0,
  )
  return [...new Set([...workshops.flatMap(workshopGoods), ...held])]
}

type WarehouseTableProps = {
  level: number
  /** On the warehouse's own page: its picture and the next level, whose price is undefined at the largest. */
  upgrade?: { price: number | undefined; gold: number; picture: ReactNode; onUpgrade: () => void }
  warehouse: Cargo
  player: Player
  goodIds: GoodId[]
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
}

const WarehouseTable = (props: WarehouseTableProps) => {
  const { level, upgrade, warehouse, player, goodIds, onStore, onTake } = props
  const capacity = warehouseLevel(level).capacity
  const used = totalUnits(warehouse)
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-stone-900">
          <Crates level={used === 0 ? 0 : used < capacity / 2 ? 2 : 3} /> Склад
          <span className="font-sans text-sm font-normal text-stone-500">
            рівень {level} з {WAREHOUSE_LEVELS.length}
          </span>
        </h3>
        <div className="flex items-center gap-2 text-sm text-stone-600 tabular-nums">
          <div className="h-2.5 w-32 overflow-hidden rounded-full border border-amber-900/40 bg-[#efe1bd]">
            <div
              className="h-full bg-[#8a5a2e]"
              style={{ width: `${Math.min(100, (used / capacity) * 100)}%` }}
            />
          </div>
          {formatAmount(used)} / {formatAmount(capacity)}
        </div>
      </div>
      {upgrade && (
        <div className={`${CARD} flex flex-wrap items-center gap-4`}>
          {upgrade.picture}
          {upgrade.price !== undefined && (
            <div className="flex min-w-48 flex-1 flex-col items-start gap-3">
              <p className="text-sm text-stone-600">
                Розширити до {formatAmount(warehouseLevel(level + 1).capacity)} місць. Утримання{' '}
                {formatAmount((level + 1) * WAREHOUSE_UPKEEP_PER_LEVEL)} дук. на день.
              </p>
              <button
                type="button"
                onClick={upgrade.onUpgrade}
                disabled={upgrade.gold < upgrade.price}
                className={`${INK_BUTTON} flex items-center gap-2 whitespace-nowrap`}
              >
                Розширити <Coin /> {formatAmount(upgrade.price)}
              </button>
            </div>
          )}
        </div>
      )}
      {goodIds.length === 0 && (
        <p className="text-sm text-stone-500">
          Склад порожній. Привези товар у трюмі, і тут з’явиться кнопка «На склад».
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {goodIds.map((goodId) => (
          <WarehouseRow
            key={goodId}
            goodId={goodId}
            stored={warehouse[goodId].quantity}
            inHold={player.cargo[goodId].quantity}
            storeLimit={Math.min(
              player.cargo[goodId].quantity,
              freeWarehouseSpace(warehouse, capacity),
            )}
            takeLimit={Math.min(warehouse[goodId].quantity, freeHoldSpace(player))}
            onStore={onStore}
            onTake={onTake}
          />
        ))}
      </div>
    </section>
  )
}

type WarehouseRowProps = {
  goodId: GoodId
  stored: number
  inHold: number
  storeLimit: number
  takeLimit: number
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
}

const WarehouseRow = (props: WarehouseRowProps) => {
  const { goodId, stored, inHold, storeLimit, takeLimit, onStore, onTake } = props
  const [quantityText, setQuantityText] = useState('')
  const typed = Number(quantityText)
  const hasTyped = quantityText !== '' && Number.isInteger(typed) && typed > 0
  const storeQuantity = hasTyped ? typed : storeLimit
  const takeQuantity = hasTyped ? typed : takeLimit
  const canStore = storeQuantity > 0 && storeQuantity <= storeLimit
  const canTake = takeQuantity > 0 && takeQuantity <= takeLimit

  return (
    <article className={`${CARD} flex flex-col gap-2`}>
      <div className="flex items-center gap-3">
        <GoodIcon goodId={goodId} className="h-11 w-11 shrink-0" />
        <h4 className="mr-auto font-serif text-lg font-bold text-stone-900">
          {GOODS[goodId].name}
        </h4>
        <div className="flex gap-3 text-sm text-stone-700 tabular-nums">
          <span className="flex items-center gap-1" title="На складі">
            <Crates level={stored > 0 ? 1 : 0} /> {formatAmount(stored)}
          </span>
          <span className="flex items-center gap-1" title="У трюмі">
            <Barrel /> {formatAmount(inHold)}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          placeholder="усе"
          value={quantityText}
          onChange={(event) => setQuantityText(event.target.value)}
          aria-label={`Скільки перемістити: ${GOODS[goodId].name}`}
          className={`h-8 w-16 shrink-0 ${INK_INPUT}`}
        />
        <button
          type="button"
          onClick={() => onStore(goodId, storeQuantity)}
          disabled={!canStore}
          className={`flex-1 ${BUY_BUTTON}`}
        >
          На склад{canStore ? ` ${formatAmount(storeQuantity)}` : ''}
        </button>
        <button
          type="button"
          onClick={() => onTake(goodId, takeQuantity)}
          disabled={!canTake}
          className={`flex-1 ${SELL_BUTTON}`}
        >
          У трюм{canTake ? ` ${formatAmount(takeQuantity)}` : ''}
        </button>
      </div>
    </article>
  )
}
