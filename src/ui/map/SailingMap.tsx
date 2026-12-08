import type { PortId } from '../../data/ports.ts'
import { positionAlong } from '../../engine/travel.ts'
import type { SailingVoyage } from '../useGame.ts'
import { mapHeading, project } from './projection.ts'
import { DOCK_OFFSET } from './dock.ts'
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
  const { point, leg } = positionAlong(voyage.route, progress)
  const rocking = Math.sin((elapsed / ROCK_PERIOD_MS) * 2 * Math.PI) * ROCK_ANGLE
  const heading = mapHeading(project(leg[0]), project(leg[1])) + rocking
  const from = DOCK_OFFSET[voyage.from]
  const to = DOCK_OFFSET[voyage.to]
  const onRoute = project(point)
  const at = {
    x: onRoute.x + from.x + (to.x - from.x) * progress,
    y: onRoute.y + from.y + (to.y - from.y) * progress,
  }
  const dayAtSea = Math.min(voyage.days, Math.floor(progress * voyage.days) + 1)

  return (
    <div className="flex flex-col gap-3">
      <SeaMap
        currentPortId={voyage.from}
        selectedPortId={voyage.to}
        route={voyage.route}
        ship={{ at, heading }}
        onSelectPort={noSelection}
      />
      <VoyageOverlay voyage={voyage} dayAtSea={dayAtSea} onSkip={skip} />
    </div>
  )
}
