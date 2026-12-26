import type { PortId } from '../../data/ports.ts'
import type { GameState } from '../../state/game.ts'
import { PARCHMENT_CARD } from '../theme.ts'
import { CaptainDesk } from './CaptainDesk.tsx'
import type { DeskSpot } from './deskView.ts'

type DeskCardProps = {
  game: GameState
  initialSpot: DeskSpot
  onGoTo: (portId: PortId) => void
  onClose: () => void
}

/** The captain's table in a window of its own over the map, from the purse or the errands. */
export const DeskCard = ({ onClose, ...desk }: DeskCardProps) => (
  <div
    className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-var(--hud-right-bottom,4.5rem)-1.5rem)] flex-col gap-2 px-4 py-3 font-serif`}
  >
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="font-semibold text-stone-900">Стіл капітана</h3>
      <button
        type="button"
        onClick={onClose}
        className="text-xl leading-none text-stone-500 hover:text-stone-900"
        aria-label="Закрити"
      >
        ×
      </button>
    </div>
    <CaptainDesk {...desk} />
  </div>
)
