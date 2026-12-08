import { useState } from 'react'
import { PORT_POSITIONS } from '../../data/map.ts'
import type { PortId } from '../../data/ports.ts'
import { planVoyage, type GameState } from '../../state/game.ts'
import { project } from './projection.ts'
import { SeaMap } from './SeaMap.tsx'
import { VoyagePanel } from './VoyagePanel.tsx'

type MapScreenProps = {
  game: GameState
  onSail: (portId: PortId) => void
}

export const MapScreen = ({ game, onSail }: MapScreenProps) => {
  const [selectedPortId, setSelectedPortId] = useState<PortId | undefined>(undefined)
  const voyage =
    selectedPortId && selectedPortId !== game.portId ? planVoyage(game, selectedPortId) : undefined
  const ship = { at: project(PORT_POSITIONS[game.portId]), heading: 0 }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <SeaMap
        currentPortId={game.portId}
        selectedPortId={selectedPortId}
        route={voyage?.route}
        ship={ship}
        onSelectPort={setSelectedPortId}
      />
      <aside>
        <VoyagePanel
          game={game}
          voyage={voyage}
          selectedPortId={selectedPortId}
          onSail={onSail}
        />
      </aside>
    </section>
  )
}
