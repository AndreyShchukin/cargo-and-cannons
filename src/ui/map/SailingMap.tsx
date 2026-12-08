import type { PortId } from '../../data/ports.ts'
import type { SailingVoyage } from '../useGame.ts'
import { pointAlong, voyagePath } from './voyagePath.ts'
import { SeaMap } from './SeaMap.tsx'
import { useVoyageAnimation } from './useVoyageAnimation.ts'
import { VoyageOverlay } from './VoyageOverlay.tsx'

/** Degrees the ship rocks to each side and how fast, so it looks afloat. */
const ROCK_ANGLE = 4
const ROCK_PERIOD_MS = 900

type SailingMapProps = {
  voyage: SailingVoyage
  onArrive: () => void
}

const noSelection = (_portId: PortId) => {}

/** The map while the ship is at sea: it follows the route and the days tick. */
export const SailingMap = ({ voyage, onArrive }: SailingMapProps) => {
  const { progress, elapsed, skip } = useVoyageAnimation(voyage.days, onArrive)
  const path = voyagePath(voyage.route, voyage.from, voyage.to)
  const { at, heading } = pointAlong(path, progress)
  const rocking = Math.sin((elapsed / ROCK_PERIOD_MS) * 2 * Math.PI) * ROCK_ANGLE
  const dayAtSea = Math.min(voyage.days, Math.floor(progress * voyage.days) + 1)

  return (
    <div className="flex flex-col gap-3">
      <SeaMap
        currentPortId={voyage.from}
        selectedPortId={voyage.to}
        path={path}
        ship={{ at, heading: heading + rocking }}
        onSelectPort={noSelection}
      />
      <VoyageOverlay voyage={voyage} dayAtSea={dayAtSea} onSkip={skip} />
    </div>
  )
}
