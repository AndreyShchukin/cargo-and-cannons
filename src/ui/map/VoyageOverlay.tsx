import { PORTS } from '../../data/ports.ts'
import type { SailingVoyage } from '../useGame.ts'

type VoyageOverlayProps = {
  voyage: SailingVoyage
  dayAtSea: number
  onSkip: () => void
}

/** Status bar under the map while the ship is at sea. */
export const VoyageOverlay = ({ voyage, dayAtSea, onSkip }: VoyageOverlayProps) => (
  <div className="flex items-center gap-4 rounded border border-slate-700 bg-slate-800 px-4 py-2">
    <p className="tabular-nums text-slate-200">
      У морі до порту <span className="font-semibold text-amber-100">{PORTS[voyage.to].name}</span>
      : день {dayAtSea} з {voyage.days}
    </p>
    <button
      type="button"
      onClick={onSkip}
      className="ml-auto rounded bg-slate-700 px-3 py-1 text-sm text-slate-100 hover:bg-slate-600"
    >
      Пропустити
    </button>
  </div>
)
