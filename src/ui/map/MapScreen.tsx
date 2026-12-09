import { useState } from 'react'
import type { PortId } from '../../data/ports.ts'
import {
  dockedPort,
  planVoyage,
  shipPosition,
  toPort,
  type GameState,
  type Location,
} from '../../state/game.ts'
import type { Notice, SailingVoyage } from '../useGame.ts'
import { SailingMap } from './SailingMap.tsx'
import { dockedShip, voyagePath } from './voyagePath.ts'
import { project } from './projection.ts'
import { SeaMap } from './SeaMap.tsx'
import { VoyagePanel } from './VoyagePanel.tsx'
import { HoldCard } from './HoldCard.tsx'
import { PortTooltip } from './PortTooltip.tsx'
import { workshopPorts } from './workshopPorts.ts'

type MapScreenProps = {
  game: GameState
  sailing: SailingVoyage | undefined
  onSail: (destination: Location) => void
  onArrive: () => void
  /** Shown after arriving, until the player enters the port or sails on. */
  arrivalNotice: Notice | undefined
  onEnterPort: () => void
}

export const MapScreen = ({
  game,
  sailing,
  onSail,
  onArrive,
  arrivalNotice,
  onEnterPort,
}: MapScreenProps) => {
  const [selectedPortId, setSelectedPortId] = useState<PortId | undefined>(undefined)
  const [hoveredPortId, setHoveredPortId] = useState<PortId | undefined>(undefined)
  const [isHoldOpen, setHoldOpen] = useState(false)
  if (sailing) {
    return (
      <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <SailingMap key={sailing.arrival.day} voyage={sailing} onArrive={onArrive} />
      </section>
    )
  }
  const currentPortId = dockedPort(game)
  const voyage = selectedPortId && planVoyage(game, toPort(selectedPortId))
  /** Hovering previews a way until a port is chosen. */
  const previewPortId = selectedPortId ?? hoveredPortId
  const shownVoyage = voyage || (previewPortId && planVoyage(game, toPort(previewPortId)))
  const ship = currentPortId
    ? dockedShip(currentPortId)
    : { at: project(shipPosition(game)), heading: 90 }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <SeaMap
        currentPortId={currentPortId}
        selectedPortId={selectedPortId}
        path={shownVoyage ? voyagePath(shownVoyage.path.points) : undefined}
        ship={ship}
        onSelectPort={setSelectedPortId}
        hoveredPortId={hoveredPortId}
        onHoverPort={setHoveredPortId}
        renderTooltip={(portId) => <PortTooltip game={game} portId={portId} />}
        onShipClick={() => setHoldOpen((open) => !open)}
        workshopPortIds={workshopPorts(game)}
      />
      <aside className="flex flex-col gap-6">
        {arrivalNotice && (
          <div className="flex flex-col gap-3 rounded border border-sky-700 bg-sky-950 px-4 py-3 text-sky-100">
            <p>{arrivalNotice.text}</p>
            <button
              type="button"
              onClick={onEnterPort}
              className="rounded bg-amber-500 px-4 py-2 font-semibold text-slate-900 hover:bg-amber-400"
            >
              Зайти в порт
            </button>
          </div>
        )}
        {isHoldOpen && <HoldCard player={game.player} onClose={() => setHoldOpen(false)} />}
        <VoyagePanel
          game={game}
          voyage={voyage || undefined}
          selectedPortId={selectedPortId}
          onSail={onSail}
        />
      </aside>
    </section>
  )
}
