import type { GameState } from '../../state/game.ts'
import { PARCHMENT_CARD } from '../theme.ts'
import type { ConvoyActions } from './fleetActions.ts'
import { FleetRoads } from './FleetRoads.tsx'

type FleetCardProps = { game: GameState; actions: ConvoyActions; onClose: () => void }

/** The fleet opened from the map. */
export const FleetCard = ({ game, actions, onClose }: FleetCardProps) => (
  <div className={`${PARCHMENT_CARD} flex flex-col`}>
    <div className="flex shrink-0 items-center justify-between gap-3 pl-4 font-serif">
      <h3 className="font-semibold">Флот</h3>
      <button type="button" onClick={onClose} className="h-10 w-11 text-xl" aria-label="Закрити">
        ×
      </button>
    </div>
    <div className="min-h-0 overflow-y-auto px-2 pb-2">
      <FleetRoads game={game} actions={actions} />
    </div>
  </div>
)
