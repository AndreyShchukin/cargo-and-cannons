import { Fragment, useMemo } from 'react'
import { GOODS, type GoodId } from '../data/goods.ts'
import {
  WORKSHOPS,
  WAREHOUSE_CAPACITY,
  WAREHOUSE_UPKEEP_PER_LEVEL,
  MAX_WORKSHOP_LEVEL,
  warehouseLevel,
  rebuildPrice,
  workshopAtLevel,
  workshopGoods,
  workshopLevel,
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
import type { Cargo } from '../engine/trade.ts'
import type { PortId } from '../data/ports.ts'
import { levelOf } from '../engine/career.ts'
import { FRIENDLY_FROM } from '../engine/reputation.ts'
import type { GameState } from '../state/game.ts'
import {
  SEAL_BUTTON,
  INK_BUTTON,
  GAIN_TEXT,
  LOSS_TEXT,
} from './theme.ts'
import { clockText, hourOf } from './dayTime.ts'
import { formatAmount, formatDays, formatRatio } from './format.ts'
import { Coin, GoodIcon } from './GoodIcon.tsx'
import { StoreForSale, StoreRoom } from './hold/StoreRoom.tsx'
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
      <StoreRoom
        portId={portId}
        capacity={warehouseCapacityIn(game.estate, portId)}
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
  const { game, portId } = props
  const warehouse = warehouseIn(game.estate, portId)
  if (!warehouse) return <StoreForSale gold={game.player.gold} onBuy={props.onBuyWarehouse} />
  const level = warehouseLevelIn(game.estate, portId)
  const price = nextWarehousePrice(game.estate, portId)
  return (
    <StoreRoom
      portId={portId}
      capacity={warehouseCapacityIn(game.estate, portId)}
      upgrade={
        price === undefined
          ? undefined
          : {
              price,
              capacity: Math.round(
                warehouseLevel(level + 1).capacity * (game.estate.perks?.storeFactor ?? 1),
              ),
              upkeep: (level + 1) * WAREHOUSE_UPKEEP_PER_LEVEL,
              onUpgrade: props.onUpgradeWarehouse,
            }
      }
      warehouse={warehouse}
      player={game.player}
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
      {/* The mark after the sign keeps phones from drawing it as an emoji. */}
      {clock.isPaused ? '▶\uFE0E' : '❚❚'}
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
