import { useMemo, useState, type ReactNode } from 'react'
import type { GoodId } from '../../data/goods.ts'
import type { PortId } from '../../data/ports.ts'
import { RELIC_IDS } from '../../data/relics.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatPercent, formatPrice } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import type { TradeVia } from '../marketTrade.ts'
import { sailorLook } from '../people/cast.ts'
import { Figure } from '../people/Person.tsx'
import { useSceneArt } from '../sceneArt.ts'
import { SceneLoader } from '../SceneLoader.tsx'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { useRevealed } from '../useRevealed.ts'
import { AmbergrisArt } from '../whale/AmbergrisArt.tsx'
import { townPaintOf, yardBackdrop } from '../yard/art/town.ts'
import { YARD_DEFS } from '../yard/art/things.ts'
import { STOCK_WORDS } from './marketRules.ts'
import type { MarketSpotId } from './marketSpots.ts'
import { crierLines, NEED_TEXT } from './merchantText.ts'
import { GoodHeap, StallFrame } from './Stall.tsx'
import { stallViewOf, type StallView } from './stallView.ts'

type MarketSquareProps = {
  game: GameState
  portId: PortId
  goods: readonly GoodId[]
  via: TradeVia
  onPick: (spot: MarketSpotId) => void
}

/** The market square: every good on a stall of its own, the town behind, the crier in front. */
export const MarketSquare = ({ game, portId, goods, via, onPick }: MarketSquareProps) => {
  const art = useSceneArt('port', portId)
  const isShown = useRevealed(art)
  const relic = RELIC_IDS.find((id) => game.spareRelics?.includes(id))
  const hasAmbergris = (game.ambergris ?? 0) > 0
  return (
    <section className="market-square" aria-label="Ринкова площа" aria-busy={!isShown}>
      {art && <SquareBackdrop art={art} />}
      <Crier key={game.day} game={game} portId={portId} />
      <ul className="market-stalls">
        {relic && (
          <Stand
            stall="antiquary"
            portId={portId}
            index={3}
            name="Антиквар"
            note="купує реліквії"
            onPick={() => onPick('antiquary')}
          >
            <svg x="98" y="66" width="68" height="68" viewBox="0 0 64 64">
              <RelicArt id={relic} />
            </svg>
          </Stand>
        )}
        {hasAmbergris && (
          <Stand
            stall="apothecary"
            portId={portId}
            index={1}
            name="Аптекар"
            note="купує амбру"
            onPick={() => onPick('apothecary')}
          >
            <svg x="98" y="66" width="68" height="68" viewBox="0 0 64 64">
              <AmbergrisArt />
            </svg>
          </Stand>
        )}
        {goods.map((goodId, index) => (
          <GoodStall
            key={goodId}
            view={stallViewOf(game, portId, goodId, via)}
            portId={portId}
            index={index}
            via={via}
            onPick={() => onPick(goodId)}
          />
        ))}
      </ul>
      <SceneLoader kind="market" isGone={isShown} />
    </section>
  )
}

/** The port's own sky and roofs, down to the paving. All of it is our own markup. */
const SquareBackdrop = ({ art }: { art: string }) => {
  const markup = useMemo(() => ({ __html: YARD_DEFS + yardBackdrop(townPaintOf(art)) }), [art])
  return (
    <svg
      viewBox="0 236 1112 316"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      className="market-town"
      dangerouslySetInnerHTML={markup}
    />
  )
}

/** The town crier: each tap brings his next cry. */
const Crier = ({ game, portId }: { game: GameState; portId: PortId }) => {
  const [turn, setTurn] = useState(0)
  const lines = crierLines(game, portId)
  const look = useMemo(() => sailorLook(portId, 5), [portId])
  return (
    <button
      type="button"
      className="market-crier"
      title="Що ще чути в місті?"
      onClick={() => setTurn((now) => now + 1)}
    >
      <span className="market-crier-figure" aria-hidden="true">
        <Figure look={look} isSmall />
        <svg key={turn} viewBox="0 0 40 48" className={`market-bell ${turn > 0 ? 'market-bell-rings' : ''}`}>
          <g stroke="#2a180c" strokeWidth="2">
            <path d="M17 2H23V16H17Z" fill="#7a4a22" />
            <path d="M20 14Q31 16 31 32L36 38H4L9 32Q9 16 20 14Z" fill="#c99a3b" />
            <circle cx="20" cy="42" r="4" fill="#8a6420" />
          </g>
        </svg>
      </span>
      <span className="market-cry" aria-live="polite">
        {lines[turn % lines.length]}
        <span className="market-more" aria-hidden="true">
          {' '}
          далі ›
        </span>
      </span>
    </button>
  )
}

type StandProps = {
  stall: string
  portId: PortId
  index: number
  name: string
  note: ReactNode
  label?: string
  flags?: ReactNode
  onPick: () => void
  /** What lies on the counter. */
  children: ReactNode
}

const Stand = ({ stall, portId, index, name, note, label, flags, onPick, children }: StandProps) => (
  <li>
    <button type="button" className="market-stall" aria-label={label} onClick={onPick}>
      <StallFrame stall={stall} portId={portId} index={index}>
        {children}
      </StallFrame>
      {flags}
      <span className="stall-board">
        <span className="stall-name">{name}</span>
        <span className="stall-price">{note}</span>
      </span>
    </button>
  </li>
)

const MOOD_WORDS = { cheap: 'дешево', dear: 'дорого' } as const

const labelOf = (view: StallView, via: TradeVia): string =>
  [
    view.name,
    `купити по ${formatPrice(view.buyPrice)}`,
    `продати по ${formatPrice(view.sellPrice)}`,
    view.mood === 'usual' ? '' : MOOD_WORDS[view.mood],
    `у порту ${STOCK_WORDS[view.level]}`,
    view.need ? NEED_TEXT[view.need] : '',
    view.lot.quantity > 0
      ? `${via === 'store' ? 'на складі' : 'у трюмі'} ${formatAmount(view.lot.quantity)}, продаж ${formatPercent(view.margin ?? 0)}`
      : '',
  ]
    .filter(Boolean)
    .join(', ')

const GoodStall = ({
  view,
  portId,
  index,
  via,
  onPick,
}: {
  view: StallView
  portId: PortId
  index: number
  via: TradeVia
  onPick: () => void
}) => (
  <Stand
    stall={view.goodId}
    portId={portId}
    index={index}
    name={view.name}
    label={labelOf(view, via)}
    onPick={onPick}
    note={
      <>
        <Coin className="inline h-4 w-4" /> {formatPrice(view.buyPrice)}
      </>
    }
    flags={
      <span className="stall-flags" aria-hidden="true">
        {view.mood !== 'usual' && (
          <span className={`stall-flag stall-flag-${view.mood}`}>{MOOD_WORDS[view.mood]}</span>
        )}
        {view.need === 'short' && <span className="stall-flag stall-flag-short">бракує</span>}
        {view.margin !== undefined && (
          <span className={`stall-flag stall-flag-own ${view.margin >= 0 ? 'is-gain' : 'is-loss'}`}>
            {formatAmount(view.lot.quantity)} од. {view.margin >= 0 ? '▲' : '▼'}
            {formatPercent(Math.abs(view.margin)).replace('+', '')}
          </span>
        )}
      </span>
    }
  >
    <GoodHeap goodId={view.goodId} level={view.level} />
  </Stand>
)
