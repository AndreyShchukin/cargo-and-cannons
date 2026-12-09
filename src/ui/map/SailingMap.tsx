import type { PortId } from '../../data/ports.ts'
import type { SailingVoyage } from '../useGame.ts'
import { pointAlong, voyagePath } from './voyagePath.ts'
import { SeaMap } from './SeaMap.tsx'
import { workshopPorts } from './workshopPorts.ts'
import { useVoyageAnimation } from './useVoyageAnimation.ts'
import { VoyageOverlay } from './VoyageOverlay.tsx'

type SailingMapProps = {
  voyage: SailingVoyage
  onArrive: () => void
}

const noSelection = (_portId: PortId) => {}

/** The map while the ship is at sea: it follows the route and the days tick. */
export const SailingMap = ({ voyage, onArrive }: SailingMapProps) => {
  const { progress, skip } = useVoyageAnimation(voyage.days, onArrive)
  const path = voyagePath(voyage.path.points)
  const { at, heading } = pointAlong(path, progress)
  const dayAtSea = Math.min(voyage.days, Math.floor(progress * voyage.days) + 1)

  return (
    <div className="flex flex-col gap-3">
      <SeaMap
        currentPortId={voyage.from.kind === 'port' ? voyage.from.portId : undefined}
        selectedPortId={voyage.destination.kind === 'port' ? voyage.destination.portId : undefined}
        path={path}
        ship={{ at, heading }}
        onSelectPort={noSelection}
        workshopPortIds={workshopPorts(voyage.arrival)}
      />
      <VoyageOverlay voyage={voyage} dayAtSea={dayAtSea} onSkip={skip} />
    </div>
  )
}
