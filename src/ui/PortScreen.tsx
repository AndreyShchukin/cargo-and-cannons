import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { cargoLoad } from '../engine/trade.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDucats } from './format.ts'
import { GoodRow } from './GoodRow.tsx'
import type { Notice } from './useGame.ts'
import { WorkshopPanel } from './WorkshopPanel.tsx'
import type { WorkshopId } from '../data/workshops.ts'

type PortScreenProps = {
  game: GameState
  /** The port the ship lies in. */
  portId: PortId
  notice: Notice | undefined
  onBuy: (goodId: GoodId, quantity: number) => void
  onSell: (goodId: GoodId, quantity: number) => void
  onBuyWorkshop: (workshopId: WorkshopId) => void
  onStore: (goodId: GoodId, quantity: number) => void
  onTake: (goodId: GoodId, quantity: number) => void
}

const NOTICE_STYLE = {
  info: 'border-sky-700 bg-sky-950 text-sky-100',
  profit: 'border-emerald-600 bg-emerald-950 text-emerald-100 text-lg font-semibold',
  loss: 'border-rose-700 bg-rose-950 text-rose-100',
  error: 'border-rose-700 bg-rose-950 text-rose-200',
} as const satisfies Record<Notice['tone'], string>

const COLUMNS = ['Товар', 'Купити', 'Продати', 'Запас', 'У трюмі', 'Закупівля', 'Угода'] as const

export const PortScreen = (props: PortScreenProps) => {
  const { game, portId, notice, onBuy, onSell, onBuyWorkshop, onStore, onTake } = props
  const { player } = game
  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-3xl font-bold text-amber-100">{PORTS[portId].name}</h1>
        <dl className="flex gap-6 text-right">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Гаманець</dt>
            <dd className="text-xl font-semibold tabular-nums text-amber-200">
              {formatDucats(player.gold)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Трюм</dt>
            <dd className="text-xl font-semibold tabular-nums">
              {formatAmount(cargoLoad(player))} / {formatAmount(player.holdCapacity)}
            </dd>
          </div>
        </dl>
      </header>

      <p
        role="status"
        className={`min-h-11 rounded border px-3 py-2 ${notice ? NOTICE_STYLE[notice.tone] : 'border-transparent'}`}
      >
        {notice?.text}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-slate-400">
              {COLUMNS.map((column, index) => (
                <th
                  key={column}
                  className={`py-2 font-normal ${index === 0 || index === 6 ? 'text-left' : 'px-3 text-right'}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GOOD_IDS.map((goodId) => (
              <GoodRow
                key={goodId}
                game={game}
                portId={portId}
                goodId={goodId}
                onBuy={onBuy}
                onSell={onSell}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Ціни за одиницю. Велика партія рухає ціну, тож точна сума угоди — на кнопці. «Закупівля» —
        середня ціна, за яку ти купив товар, і різниця з ціною продажу тут.
      </p>
      <WorkshopPanel
        game={game}
        portId={portId}
        onBuyWorkshop={onBuyWorkshop}
        onStore={onStore}
        onTake={onTake}
      />
    </section>
  )
}
