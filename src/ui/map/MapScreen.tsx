import { useState } from 'react'
import { PORT_POSITIONS } from '../../data/map.ts'
import type { PortId } from '../../data/ports.ts'
import { planVoyage, type GameState } from '../../state/game.ts'
import type { SailingVoyage } from '../useGame.ts'
import { project } from './projection.ts'
import { SailingMap } from './SailingMap.tsx'
import { SeaMap } from './SeaMap.tsx'
import { VoyagePanel } from './VoyagePanel.tsx'

type MapScreenProps = {
  game: GameState
  sailing: SailingVoyage | undefined
  onSail: (portId: PortId) => void
  onArrive: () => void
}

export const MapScreen = ({ game, sailing, onSail, onArrive }: MapScreenProps) => {
  const [selectedPortId, setSelectedPortId] = useState<PortId | undefined>(undefined)
  if (sailing) {
    return (
      <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <SailingMap key={sailing.to} voyage={sailing} onArrive={onArrive} />
      </section>
    )
  }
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
