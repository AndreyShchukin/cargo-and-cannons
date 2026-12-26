import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PORTS, type PortId } from '../data/ports.ts'
import { ROLE_NAME, SHIP_TYPES, type ShipType, type ShipTypeId } from '../data/ships.ts'
import { levelOf, upkeepFactorOf } from '../engine/career.ts'
import { needsPatent, titleFor } from '../engine/titles.ts'
import { buildDays, dailyUpkeep, holdFor } from '../engine/shipyard.ts'
import type { GameState } from '../state/game.ts'
import { formatAmount, formatDays } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { SHIP_HISTORIES } from './shipHistories.ts'
import { ShipFigure } from './ships/shipFigure.tsx'
import { PLAYER_LOOK } from './ships/shipLooks.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from './theme.ts'

export type Action = {
  label: string
  /** Ducats on the button; none for actions that cost nothing. */
  ducats?: number
  /** Why the action cannot be taken; the button is then disabled and this shows under it. */
  blocked?: string
  note?: string
  onClick: () => void
}

/** A kind of ship the yard offers: how many stand ready, whether it builds her, and what can be done. */
export type CatalogOffer = {
  type: ShipTypeId
  ready: number
  isBuilt: boolean
  /** The first is the main one; the rest are drawn as plain buttons. */
  actions: Action[]
}

/** A ship drawn in a small framed vignette of sea. */
export const ShipPicture = ({ type, className }: { type: ShipTypeId; className: string }) => (
  <svg viewBox="-27 -34 54 40" className={className} aria-hidden="true">
    <rect x="-27" y="0" width="54" height="6" fill="#bfc3ab" />
    <path d="M-27 0 H27" stroke="#5a3c20" strokeWidth="0.4" opacity="0.6" />
    <ShipFigure type={type} look={PLAYER_LOOK} />
  </svg>
)

type ActionButtonProps = { action: Action; isSecondary?: boolean }

export const ActionButton = ({ action, isSecondary = false }: ActionButtonProps) => (
  <div className="flex flex-col gap-1">
    <button
      type="button"
      onClick={action.onClick}
      disabled={action.blocked !== undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap ${
        isSecondary ? `${INK_BUTTON} py-2` : SEAL_BUTTON
      }`}
    >
      {action.label}
      {action.ducats !== undefined && (
        <span className="inline-flex items-center gap-1 text-sm font-normal opacity-90">
          <Coin className="h-4 w-4" />
          {formatAmount(action.ducats)}
        </span>
      )}
    </button>
    <p className={`text-xs ${action.blocked ? LOSS_TEXT : 'text-stone-500'}`}>
      {action.blocked ?? action.note}
    </p>
  </div>
)

type ShipCatalogProps = {
  game: GameState
  portId: PortId
  offers: CatalogOffer[]
  /** The kind of ship to open the book at. */
  startAt?: ShipTypeId
  onClose: () => void
}

/**
 * The yard's own window over the port: one card per ship, slid through by
 * swipe, arrows or the dots below. It closes once the player buys or orders,
 * so the yard's notice and the new ship show at once.
 */
export const ShipCatalog = ({ game, portId, offers, startAt, onClose }: ShipCatalogProps) => {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(() =>
    Math.max(0, offers.findIndex(({ type }) => type === startAt)),
  )
  const first = useRef(index)
  // Opened at her page at once, without sliding past the others.
  useLayoutEffect(() => {
    const node = track.current
    if (node) node.scrollLeft = first.current * node.clientWidth
  }, [])
  const shown = Math.min(index, Math.max(0, offers.length - 1))

  const goTo = (next: number) => {
    const node = track.current
    if (!node) return
    const target = Math.max(0, Math.min(offers.length - 1, next))
    node.scrollTo({ left: target * node.clientWidth, behavior: 'smooth' })
    setIndex(target)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      else if (event.key === 'ArrowLeft') goTo(shown - 1)
      else if (event.key === 'ArrowRight') goTo(shown + 1)
      else return
      // The port behind listens for Escape too: this window answers first and alone.
      event.stopPropagation()
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  })

  // A purchase or an order changes these: the window has done its work.
  const deal = `${game.ship.type}|${game.order?.type ?? ''}|${game.convoys?.length ?? 0}`
  const opened = useRef(deal)
  useEffect(() => {
    if (deal !== opened.current) onClose()
  }, [deal, onClose])

  const onScroll = () => {
    const node = track.current
    if (!node || node.clientWidth === 0) return
    setIndex(Math.round(node.scrollLeft / node.clientWidth))
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Кораблі верфі, ${PORTS[portId].name}`}
      className="absolute inset-0 z-40 flex flex-col bg-[#f4e9cc] safe-p-0 font-sans text-stone-800 sm:rounded-md sm:p-0"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-amber-900/30 px-3 py-2 sm:px-5 short:py-1">
        <button
          type="button"
          onClick={onClose}
          className={`shrink-0 whitespace-nowrap ${INK_BUTTON} min-h-11`}
        >
          ← До верфі
        </button>
        <h2 className="min-w-0 flex-1 truncate font-serif text-lg font-semibold text-stone-900 sm:text-xl">
          Кораблі верфі
        </h2>
        <span className="shrink-0 text-sm text-stone-500 tabular-nums">
          {shown + 1} / {offers.length}
        </span>
      </header>
      <div
        ref={track}
        onScroll={onScroll}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none]"
      >
        {offers.map((offer, i) => (
          <div
            key={offer.type}
            className="flex w-full shrink-0 snap-center justify-center overflow-y-auto px-3 py-3 sm:px-5"
            aria-hidden={i !== shown}
            inert={i !== shown}
          >
            <ShipCard offer={offer} game={game} />
          </div>
        ))}
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-amber-900/30 px-3 py-2 sm:px-5 short:py-1">
        <button
          type="button"
          onClick={() => goTo(shown - 1)}
          disabled={shown === 0}
          aria-label="Попередній корабель"
          className={`h-11 w-11 shrink-0 text-xl ${INK_BUTTON}`}
        >
          ‹
        </button>
        <div className="flex min-w-0 flex-wrap items-center justify-center gap-1">
          {offers.map((offer, i) => (
            <button
              key={offer.type}
              type="button"
              onClick={() => goTo(i)}
              aria-label={SHIP_TYPES[offer.type].name}
              aria-current={i === shown}
              className="flex h-11 min-w-6 items-center justify-center"
            >
              <span
                className={`block h-2.5 rounded-full transition-all ${
                  i === shown ? 'w-6 bg-[#5a3a1c]' : 'w-2.5 bg-amber-900/30'
                }`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => goTo(shown + 1)}
          disabled={shown >= offers.length - 1}
          aria-label="Наступний корабель"
          className={`h-11 w-11 shrink-0 text-xl ${INK_BUTTON}`}
        >
          ›
        </button>
      </footer>
    </div>
  )
}

/** One ship: her picture and name, her story, her figures against the player's ship, and the deal. */
const ShipCard = ({ offer, game }: { offer: CatalogOffer; game: GameState }) => {
  const spec = SHIP_TYPES[offer.type]
  const history = SHIP_HISTORIES[offer.type]
  const [main, ...rest] = offer.actions
  return (
    <article className="grid h-fit w-full max-w-4xl grid-cols-1 gap-4 rounded-md border border-amber-900/40 bg-[#fbf5e4] p-4 shadow-sm landscape:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex flex-col gap-3">
        <div className="rounded border border-amber-900/20 bg-[#efe3c3]/60 px-2 pt-2">
          <ShipPicture type={offer.type} className="mx-auto h-32 w-full max-w-72 short:h-20" />
        </div>
        <div>
          <h3 className="font-serif text-2xl font-bold text-stone-900">{spec.name}</h3>
          <p className="text-sm text-stone-500">
            {ROLE_NAME[spec.role]} · {spec.origin}
            {!spec.oceanGoing && ' · прибережний'}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
            <span className="font-semibold tabular-nums">Ціна {formatAmount(spec.price)} дук.</span>
            <Availability offer={offer} />
          </p>
          <RankNeeded type={offer.type} level={levelOf(game.career)} />
        </div>
        <Stats
          type={{ ...spec, hold: holdFor(game.career, spec.id) }}
          compare={{ ...SHIP_TYPES[game.ship.type], hold: game.player.holdCapacity }}
          upkeep={(type) => dailyUpkeep(type, upkeepFactorOf(game.career))}
        />
      </div>
      <div className="flex flex-col gap-3">
        {history && (
          <p className="font-serif text-[15px] leading-relaxed text-stone-700 italic">{history}</p>
        )}
        <div className="mt-auto flex flex-col gap-2">
          {main && <ActionButton action={main} />}
          {rest.map((action) => (
            <ActionButton key={action.label} action={action} isSecondary />
          ))}
        </div>
      </div>
    </article>
  )
}

/** The rank the yard asks of her captain, with a padlock while the player has not reached it. */
const RankNeeded = ({ type, level }: { type: ShipTypeId; level: number }) => {
  const title = titleFor(type)
  const isOpen = level >= title.level
  return (
    <p
      className={`mt-1 flex items-center gap-1.5 text-sm ${isOpen ? 'text-stone-600' : LOSS_TEXT}`}
    >
      {isOpen ? <RankStar /> : <Padlock />}
      Звання «{title.name}»{title.level > 1 && `, рівень ${title.level}`}
      {needsPatent(type) && ' + патент корони'}
    </p>
  )
}

const RankStar = () => (
  <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path
      d="M8 1.5 L9.9 5.8 L14.5 6.2 L11 9.3 L12 13.8 L8 11.4 L4 13.8 L5 9.3 L1.5 6.2 L6.1 5.8 Z"
      fill="#b08a3e"
      stroke="#5a3c20"
      strokeWidth="0.8"
    />
  </svg>
)

const Padlock = () => (
  <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M5 7 V5 a3 3 0 0 1 6 0 V7" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <rect x="3.5" y="7" width="9" height="7" rx="1.2" fill="currentColor" />
  </svg>
)

const Availability = ({ offer }: { offer: CatalogOffer }) => (
  <span className="text-stone-600">
    {offer.ready > 0
      ? offer.ready === 1
        ? 'одна готова'
        : `готових: ${offer.ready}`
      : `будують ${formatDays(buildDays(offer.type))}`}
  </span>
)

type StatsProps = { type: ShipType; compare: ShipType; upkeep: (type: ShipTypeId) => number }

/** Hold, speed, hull, gun ports and crew, each marked olive or brick against the player's ship. */
const Stats = ({ type, compare, upkeep }: StatsProps) => (
  <dl className="grid grid-cols-3 gap-x-3 gap-y-2 rounded border border-amber-900/15 bg-[#f4ead0]/70 p-2 text-sm">
    <Stat label="Трюм" value={type.hold} base={compare.hold} />
    <Stat label="Миль/день" value={type.speed} base={compare.speed} />
    <Stat label="Корпус" value={type.hull} base={compare.hull} />
    <Stat label="Гармат" value={type.gunPorts} base={compare.gunPorts} />
    <Stat label="Команда" value={type.crew.min} shown={`${type.crew.min}–${type.crew.max}`} />
    <Stat
      label="Утримання"
      value={upkeep(type.id)}
      shown={`${formatAmount(upkeep(type.id))}/день`}
    />
  </dl>
)

type StatProps = {
  label: string
  value: number
  base?: number | undefined
  shown?: string | undefined
}

const Stat = ({ label, value, base, shown }: StatProps) => {
  const tone = base === undefined || base === value ? '' : value > base ? GAIN_TEXT : LOSS_TEXT
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-stone-500">{label}</dt>
      <dd className={`font-semibold tabular-nums ${tone || 'text-stone-900'}`}>
        {shown ?? formatAmount(value)}
      </dd>
    </div>
  )
}
