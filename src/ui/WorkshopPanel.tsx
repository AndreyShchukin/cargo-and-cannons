import { useState } from 'react'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import {
  WAREHOUSE_CAPACITY,
  workshopsIn,
  type Workshop,
  type WorkshopId,
} from '../data/workshops.ts'
import {
  dailyOutput,
  daysOfInputLeft,
  freeWarehouseSpace,
  ownsWorkshop,
  paybackDays,
  warehouseIn,
} from '../engine/production.ts'
import { freeHoldSpace, totalUnits, type Cargo, type Player } from '../engine/trade.ts'
import type { PortId } from '../data/ports.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDays, formatDucats } from './format.ts'

type WorkshopPanelProps = {
  game: GameState
  portId: PortId
  onBuyWorkshop: (workshopId: WorkshopId) => void
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
}

const recipe = (workshop: Workshop): string =>
  `${GOODS[workshop.input].name} ×${workshop.inputPerOutput} → ${GOODS[workshop.output].name} ×1, до ${formatAmount(workshop.outputPerDay)} на день`

/** Workshops that can be bought in this port, and the player's warehouse here. */
export const WorkshopPanel = ({
  game,
  portId,
  onBuyWorkshop,
  onStore,
  onTake,
}: WorkshopPanelProps) => {
  const workshops = workshopsIn(portId)
  const warehouse = warehouseIn(game.estate, portId)
  if (workshops.length === 0 && !warehouse) return null

  return (
    <section className="flex flex-col gap-3 rounded border border-amber-800/50 bg-slate-800/60 px-4 py-3">
      <h2 className="text-xl font-semibold text-amber-100">Майстерні</h2>
      {workshops.map((workshop) =>
        ownsWorkshop(game.estate, workshop.id) && warehouse ? (
          <WorkshopStatus key={workshop.id} workshop={workshop} warehouse={warehouse} />
        ) : (
          <WorkshopOffer key={workshop.id} game={game} workshop={workshop} onBuy={onBuyWorkshop} />
        ),
      )}
      {warehouse && (
        <WarehouseTable
          warehouse={warehouse}
          player={game.player}
          goodIds={warehouseGoods(workshops, warehouse, game.player)}
          onStore={onStore}
          onTake={onTake}
        />
      )}
    </section>
  )
}

type WorkshopOfferProps = {
  game: GameState
  workshop: Workshop
  onBuy: (workshopId: WorkshopId) => void
}

const WorkshopOffer = ({ game, workshop, onBuy }: WorkshopOfferProps) => {
  const payback = paybackDays(workshop, game.market[workshop.portId])
  const canAfford = game.player.gold >= workshop.price
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-medium text-amber-100">{workshop.name}</p>
        <p className="text-sm text-slate-400">
          {recipe(workshop)}. Склад на {formatAmount(WAREHOUSE_CAPACITY)} місць у подарунок.
        </p>
        <p className="text-sm text-slate-400">
          {payback === undefined
            ? 'За нинішніх цін тут не окупиться.'
            : `За нинішніх цін окупиться приблизно за ${formatDays(payback)} роботи.`}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onBuy(workshop.id)}
        disabled={!canAfford}
        className="rounded bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-600 disabled:bg-slate-700 disabled:text-slate-400"
      >
        Купити за {formatDucats(workshop.price)}
      </button>
    </div>
  )
}

type WorkshopStatusProps = { workshop: Workshop; warehouse: Cargo }

const WorkshopStatus = ({ workshop, warehouse }: WorkshopStatusProps) => {
  const today = dailyOutput(workshop, warehouse)
  const days = daysOfInputLeft(workshop, warehouse)
  const output = GOODS[workshop.output].name.toLowerCase()
  const input = GOODS[workshop.input].name.toLowerCase()
  return (
    <div>
      <p className="font-medium text-amber-100">
        {workshop.name}{' '}
        <span className={today > 0 ? 'text-emerald-400' : 'text-rose-400'}>
          · {today > 0 ? 'працює' : 'простоює'}
        </span>
      </p>
      <p className="text-sm text-slate-400">
        {today > 0
          ? `Завтра зробить ${formatAmount(today)} од. «${output}». Сировини (${input}) ще на ${formatDays(days)}.`
          : `Немає сировини: вивантаж ${input} на склад (${workshop.inputPerOutput} на 1 од. «${output}»).`}
      </p>
    </div>
  )
}

/** The workshops' goods first, then anything else in the warehouse or the hold. */
const warehouseGoods = (workshops: Workshop[], warehouse: Cargo, player: Player): GoodId[] => {
  const held = GOOD_IDS.filter(
    (goodId) => warehouse[goodId].quantity > 0 || player.cargo[goodId].quantity > 0,
  )
  return [...new Set([...workshops.flatMap((w) => [w.input, w.output]), ...held])]
}

type WarehouseTableProps = {
  warehouse: Cargo
  player: Player
  goodIds: GoodId[]
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
}

const WarehouseTable = ({ warehouse, player, goodIds, onStore, onTake }: WarehouseTableProps) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-baseline justify-between">
      <h3 className="font-semibold text-amber-100">Склад</h3>
      <span className="text-sm text-slate-400 tabular-nums">
        {formatAmount(totalUnits(warehouse))} / {formatAmount(WAREHOUSE_CAPACITY)} місць
      </span>
    </div>
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs uppercase tracking-wide text-slate-400">
          <th className="py-1 text-left font-normal">Товар</th>
          <th className="px-3 text-right font-normal">На складі</th>
          <th className="px-3 text-right font-normal">У трюмі</th>
          <th className="py-1 pl-3 text-left font-normal">Перемістити</th>
        </tr>
      </thead>
      <tbody>
        {goodIds.map((goodId) => (
          <WarehouseRow
            key={goodId}
            goodId={goodId}
            stored={warehouse[goodId].quantity}
            inHold={player.cargo[goodId].quantity}
            storeLimit={Math.min(player.cargo[goodId].quantity, freeWarehouseSpace(warehouse))}
            takeLimit={Math.min(warehouse[goodId].quantity, freeHoldSpace(player))}
            onStore={onStore}
            onTake={onTake}
          />
        ))}
      </tbody>
    </table>
  </div>
)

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
    <tr className="border-t border-slate-700/60">
      <td className="py-1.5 pr-3 font-medium text-amber-100">{GOODS[goodId].name}</td>
      <td className="px-3 text-right tabular-nums">{stored > 0 ? formatAmount(stored) : '—'}</td>
      <td className="px-3 text-right tabular-nums">{inHold > 0 ? formatAmount(inHold) : '—'}</td>
      <td className="py-1.5 pl-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            step={1}
            placeholder="усе"
            value={quantityText}
            onChange={(event) => setQuantityText(event.target.value)}
            aria-label={`Скільки перемістити: ${GOODS[goodId].name}`}
            className="w-16 rounded border border-slate-600 bg-slate-800 px-2 py-1 text-right tabular-nums"
          />
          <button
            type="button"
            onClick={() => onStore(goodId, storeQuantity)}
            disabled={!canStore}
            className="w-36 rounded bg-sky-800 px-3 py-1 text-white hover:bg-sky-700 disabled:bg-slate-700 disabled:text-slate-400"
          >
            На склад{canStore ? ` ${formatAmount(storeQuantity)}` : ''}
          </button>
          <button
            type="button"
            onClick={() => onTake(goodId, takeQuantity)}
            disabled={!canTake}
            className="w-36 rounded bg-amber-800 px-3 py-1 text-white hover:bg-amber-700 disabled:bg-slate-700 disabled:text-slate-400"
          >
            У трюм{canTake ? ` ${formatAmount(takeQuantity)}` : ''}
          </button>
        </div>
      </td>
    </tr>
  )
}
