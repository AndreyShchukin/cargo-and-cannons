import { useEffect, useState } from 'react'
import { GOOD_IDS, type GoodId } from '../data/goods.ts'
import { PORTS, type PortId } from '../data/ports.ts'
import { PORT_STATE, STATES } from '../data/states.ts'
import { workshopsIn, type WorkshopId } from '../data/workshops.ts'
import { warehouseIn } from '../engine/production.ts'
import { cargoLoad } from '../engine/trade.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount } from './format.ts'
import { Barrel, Coin } from './GoodIcon.tsx'
import { PortVignette } from './PortVignette.tsx'
import { GoodCard } from './GoodCard.tsx'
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
          <nav className="flex shrink-0 gap-1 border-b border-amber-900/30 px-5">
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
            className={`rounded border px-3 py-2 font-sans empty:hidden ${notice ? NOTICE_STYLE[notice.tone] : 'border-transparent'}`}
          >
            {notice?.text}
          </p>
          {shownTab === 'market' ? <Market {...props} /> : <WorkshopPanel {...props} />}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-amber-900/30 px-5 py-3 font-sans">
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
    <header className="relative shrink-0 overflow-hidden border-b border-amber-900/40">
      <PortVignette portId={portId} />
      <div className="relative flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 sm:py-6">
        <svg viewBox="-14 -14 28 28" className="h-14 w-14 shrink-0 drop-shadow" aria-hidden="true">
          <CoatOfArms stateId={stateId} x={0} y={0} size={24} />
        </svg>
        <div className="mr-auto rounded bg-[#f4e9cc]/80 px-2 py-0.5 sm:bg-transparent sm:p-0">
          <h1 className="text-3xl leading-tight font-bold text-stone-900 sm:text-4xl">
            {PORTS[portId].name}
          </h1>
          <p className="text-sm text-stone-600 italic">{STATES[stateId].name}</p>
        </div>
        <dl className="flex gap-2 font-sans">
          <div className="flex items-center gap-1.5 rounded border border-amber-900/30 bg-[#f4e9cc]/90 px-2.5 py-1">
            <Coin className="h-5 w-5" />
            <dt className="sr-only">Гаманець</dt>
            <dd className="font-bold text-amber-900 tabular-nums">{formatAmount(player.gold)}</dd>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-amber-900/30 bg-[#f4e9cc]/90 px-2.5 py-1">
            <Barrel className="h-5 w-5" />
            <dt className="sr-only">Трюм</dt>
            <dd className="font-bold tabular-nums">
              {formatAmount(cargoLoad(player))}/{formatAmount(player.holdCapacity)}
            </dd>
          </div>
        </dl>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрити порт"
        className="absolute top-1.5 right-2 rounded bg-[#f4e9cc]/80 px-2 text-2xl leading-none text-stone-600 hover:text-stone-900"
      >
        ×
      </button>
    </header>
  )
}

const Market = ({ game, portId, onBuy, onSell }: PortScreenProps) => (
  <>
    <div className="grid grid-cols-1 gap-3 font-sans sm:grid-cols-2 lg:grid-cols-4">
      {GOOD_IDS.map((goodId) => (
        <GoodCard
          key={goodId}
          game={game}
          portId={portId}
          goodId={goodId}
          onBuy={onBuy}
          onSell={onSell}
        />
      ))}
    </div>
    <p className="font-sans text-xs text-stone-500">
      Ціни за одиницю. Велика партія рухає ціну, тож точна сума угоди на кнопці. Стрілка показує,
      наскільки тут продаж вигідніший чи гірший за твою закупівлю.
    </p>
  </>
)
