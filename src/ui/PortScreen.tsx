import { useEffect, useState } from 'react'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { workshopsIn, type WorkshopId } from '../data/workshops.ts'
import { warehouseIn } from '../engine/production.ts'
import { cargoLoad } from '../engine/trade.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDucats } from './format.ts'
import { GoodRow } from './GoodRow.tsx'
import { CoatOfArms } from './map/CoatOfArms.tsx'
import { INK_BUTTON, SEAL_BUTTON } from './theme.ts'
import type { Notice } from './useGame.ts'
import { WorkshopPanel } from './WorkshopPanel.tsx'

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
  onWaitDay: () => void
  onClose: () => void
}

type Tab = 'market' | 'workshops'

const TAB_LABELS = { market: 'Ринок', workshops: 'Майстерні та склад' } as const satisfies Record<
  Tab,
  string
>

const NOTICE_STYLE = {
  info: 'border-amber-900/30 bg-amber-900/5 text-stone-800',
  profit: 'border-[#4f6b2a]/50 bg-[#4f6b2a]/10 text-[#3b5220] text-lg font-semibold',
  loss: 'border-[#8a3a1e]/40 bg-[#8a3a1e]/10 text-[#7a3218]',
  error: 'border-[#8a3a1e]/40 bg-[#8a3a1e]/10 text-[#7a3218]',
} as const satisfies Record<Notice['tone'], string>

const COLUMNS = ['Товар', 'Купити', 'Продати', 'Запас', 'У трюмі', 'Закупівля', 'Угода'] as const

/** The port, opened over the map like a merchant's ledger: market, workshops, warehouse. */
export const PortScreen = (props: PortScreenProps) => {
  const { game, portId, notice, onWaitDay, onClose } = props
  const [tab, setTab] = useState<Tab>('market')
  const hasWorkshops =
    workshopsIn(portId).length > 0 || warehouseIn(game.estate, portId) !== undefined
  const shownTab: Tab = hasWorkshops ? tab : 'market'

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/55 p-3 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Порт ${PORTS[portId].name}`}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-full w-full max-w-6xl flex-col rounded-md border-4 border-double border-amber-900/70 bg-[#f4e9cc] font-serif text-stone-800 shadow-2xl shadow-black/60"
      >
        <PortHeader game={game} portId={portId} onClose={onClose} />
        {hasWorkshops && (
          <nav className="flex gap-1 border-b border-amber-900/30 px-5">
            {(['market', 'workshops'] as const).map((each) => (
              <button
                key={each}
                type="button"
                onClick={() => setTab(each)}
                aria-current={shownTab === each ? 'page' : undefined}
                className={`-mb-px border-b-2 px-3 py-2 font-semibold ${
                  shownTab === each
                    ? 'border-amber-900 text-stone-900'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                {TAB_LABELS[each]}
              </button>
            ))}
          </nav>
        )}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 py-4">
          <p
            role="status"
            className={`min-h-11 rounded border px-3 py-2 font-sans ${notice ? NOTICE_STYLE[notice.tone] : 'border-transparent'}`}
          >
            {notice?.text}
          </p>
          {shownTab === 'market' ? <MarketTable {...props} /> : <WorkshopPanel {...props} />}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-amber-900/30 px-5 py-3 font-sans">
          <button type="button" onClick={onWaitDay} className={INK_BUTTON}>
            Чекати день у порту
          </button>
          <button type="button" onClick={onClose} className={SEAL_BUTTON}>
            На мапу
          </button>
        </footer>
      </section>
    </div>
  )
}

type PortHeaderProps = { game: GameState; portId: PortId; onClose: () => void }

const PortHeader = ({ game, portId, onClose }: PortHeaderProps) => {
  const { player } = game
  const stateId = PORT_STATE[portId]
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-amber-900/30 px-5 py-3">
      <svg viewBox="-14 -14 28 28" className="h-12 w-12 shrink-0" aria-hidden="true">
        <CoatOfArms stateId={stateId} x={0} y={0} size={24} />
      </svg>
      <div className="mr-auto">
        <h1 className="text-3xl leading-tight font-bold text-stone-900">{PORTS[portId].name}</h1>
        <p className="text-sm text-stone-500 italic">{STATES[stateId].name}</p>
      </div>
      <dl className="flex gap-6 text-right">
        <div>
          <dt className="text-xs tracking-wide text-stone-500 uppercase">Гаманець</dt>
          <dd className="text-xl font-bold text-amber-900 tabular-nums">
            {formatDucats(player.gold)}
          </dd>
        </div>
        <div>
          <dt className="text-xs tracking-wide text-stone-500 uppercase">Трюм</dt>
          <dd className="text-xl font-bold tabular-nums">
            {formatAmount(cargoLoad(player))} / {formatAmount(player.holdCapacity)}
          </dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрити порт"
        className="-mr-1 self-start rounded px-2 text-2xl leading-none text-stone-500 hover:bg-amber-900/10 hover:text-stone-900"
      >
        ×
      </button>
    </header>
  )
}

const MarketTable = ({ game, portId, onBuy, onSell }: PortScreenProps) => (
  <>
    <div className="overflow-x-auto font-sans">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs tracking-wide text-stone-500 uppercase">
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
    <p className="font-sans text-xs text-stone-500">
      Ціни за одиницю. Велика партія рухає ціну, тож точна сума угоди — на кнопці. «Закупівля» —
      середня ціна, за яку ти купив товар, і різниця з ціною продажу тут.
    </p>
  </>
)
