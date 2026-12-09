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
import { PortScene, type PlaceId, type Places } from './PortScene.tsx'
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

/** Where the player stands: on the quay choosing, or inside one of the open places. */
type View = 'quay' | 'market' | 'workshops'

const VIEW_TITLES = { market: 'Ринок', workshops: 'Майстерні та склад' } as const satisfies Record<
  Exclude<View, 'quay'>,
  string
>

const placesIn = (hasWorkshops: boolean): Places => ({
  tavern: { label: 'Таверна', isOpen: false, note: 'скоро' },
  market: { label: 'Ринок', isOpen: true },
  workshops: hasWorkshops
    ? { label: 'Майстерні та склад', isOpen: true }
    : { label: 'Майстерні', isOpen: false, note: 'тут немає' },
  shipyard: { label: 'Верф', isOpen: false, note: 'скоро' },
  harbour: { label: 'Вийти в море', isOpen: true },
})

const PLACE_LIST = [
  'market',
  'workshops',
  'tavern',
  'shipyard',
  'harbour',
] as const satisfies readonly PlaceId[]

const NOTICE_STYLE = {
  info: 'border-amber-900/30 bg-amber-900/5 text-stone-800',
  profit: 'border-[#4f6b2a]/50 bg-[#4f6b2a]/10 text-[#3b5220] text-lg font-semibold',
  loss: 'border-[#8a3a1e]/40 bg-[#8a3a1e]/10 text-[#7a3218]',
  error: 'border-[#8a3a1e]/40 bg-[#8a3a1e]/10 text-[#7a3218]',
} as const satisfies Record<Notice['tone'], string>

/** The port, opened over the map: first the harbour scene, then the place the player picks. */
export const PortScreen = (props: PortScreenProps) => {
  const { game, portId, notice, onWaitDay, onClose } = props
  const [view, setView] = useState<View>('quay')
  const hasWorkshops =
    workshopsIn(portId).length > 0 || warehouseIn(game.estate, portId) !== undefined
  const places = placesIn(hasWorkshops)

  const pick = (place: PlaceId) => {
    if (place === 'harbour') onClose()
    else if (place === 'market' || place === 'workshops') setView(place)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (view === 'quay') onClose()
      else setView('quay')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, view])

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
        <PortHeader game={game} portId={portId} hasVignette={view !== 'quay'} onClose={onClose} />
        {view !== 'quay' && (
          <nav className="flex shrink-0 items-center gap-3 border-b border-amber-900/30 px-5 py-2">
            <button type="button" onClick={() => setView('quay')} className={INK_BUTTON}>
              ← До порту
            </button>
            <h2 className="text-xl font-semibold text-stone-900">{VIEW_TITLES[view]}</h2>
          </nav>
        )}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-5 py-4">
          <p
            role="status"
            className={`rounded border px-3 py-2 font-sans empty:hidden ${notice ? NOTICE_STYLE[notice.tone] : 'border-transparent'}`}
          >
            {notice?.text}
          </p>
          {view === 'quay' && <Quay portId={portId} places={places} onPick={pick} />}
          {view === 'market' && <Market {...props} />}
          {view === 'workshops' && <WorkshopPanel {...props} />}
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

type QuayProps = { portId: PortId; places: Places; onPick: (place: PlaceId) => void }

/** The harbour scene; on narrow screens the same places also come as a plain list below it. */
const Quay = ({ portId, places, onPick }: QuayProps) => (
  <>
    <div className="overflow-hidden rounded border-2 border-amber-900/50 shadow-inner">
      <PortScene portId={portId} places={places} onPick={onPick} />
    </div>
    <p className="hidden text-center text-sm text-stone-600 italic sm:block">
      Обери, куди піти: клацни на будівлю.
    </p>
    <ul className="grid grid-cols-2 gap-2 font-sans sm:hidden">
      {PLACE_LIST.map((place) => (
        <li key={place}>
          <button
            type="button"
            disabled={!places[place].isOpen}
            onClick={() => onPick(place)}
            className={`w-full ${INK_BUTTON}`}
          >
            {places[place].label}
            {!places[place].isOpen && (
              <span className="ml-1 text-xs italic">({places[place].note})</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  </>
)

type PortHeaderProps = {
  game: GameState
  portId: PortId
  /** The small harbour engraving; left out on the quay, where the big scene shows. */
  hasVignette: boolean
  onClose: () => void
}

const PortHeader = ({ game, portId, hasVignette, onClose }: PortHeaderProps) => {
  const { player } = game
  const stateId = PORT_STATE[portId]
  return (
    <header className="relative shrink-0 overflow-hidden border-b border-amber-900/40">
      {hasVignette && <PortVignette portId={portId} />}
      <div
        className={`relative flex flex-wrap items-center gap-x-5 gap-y-2 px-5 ${hasVignette ? 'py-4 sm:py-6' : 'py-3'}`}
      >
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
