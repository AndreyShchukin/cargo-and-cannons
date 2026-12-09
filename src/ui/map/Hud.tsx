import { PORTS, type PortId } from '../../data/ports.ts'
import { cargoLoad } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { PARCHMENT_CARD } from '../theme.ts'

type HudProps = {
  game: GameState
  /** The port the ship lies in, if any. */
  portId: PortId | undefined
  isHoldOpen: boolean
  onToggleHold: () => void
  onOpenPort: () => void
}

const ITEM = 'flex items-baseline gap-1.5 whitespace-nowrap'
const LABEL = 'text-xs uppercase tracking-wide text-stone-500'

/** The strip along the top of the map: the date, the purse, the hold and the port. */
export const Hud = ({ game, portId, isHoldOpen, onToggleHold, onOpenPort }: HudProps) => {
  const { player } = game
  return (
    <header
      className={`${PARCHMENT_CARD} absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 font-serif`}
    >
      <p className={ITEM}>
        <span className={LABEL}>День</span>
        <span className="text-lg font-bold tabular-nums">{game.day}</span>
      </p>
      <p className={ITEM}>
        <span className={LABEL}>Гаманець</span>
        <span className="text-lg font-bold text-amber-900 tabular-nums">
          {formatDucats(player.gold)}
        </span>
      </p>
      <button
        type="button"
        onClick={onToggleHold}
        aria-expanded={isHoldOpen}
        className={`${ITEM} rounded px-1 hover:bg-amber-900/10`}
      >
        <span className={LABEL}>Трюм</span>
        <span className="text-lg font-bold tabular-nums">
          {formatAmount(cargoLoad(player))}/{formatAmount(player.holdCapacity)}
        </span>
      </button>
      {portId && (
        <button
          type="button"
          onClick={onOpenPort}
          className="rounded border border-red-950 bg-red-800 px-3 py-1 text-sm font-semibold text-amber-50 shadow hover:bg-red-700"
        >
          ⚓ {PORTS[portId].name}: зайти в порт
        </button>
      )}
    </header>
  )
}
