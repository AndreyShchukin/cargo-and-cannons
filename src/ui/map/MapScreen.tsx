import { useState } from 'react'
import type { PortId } from '../../data/ports.ts'
import { planVoyage, type GameState } from '../../state/game.ts'
import type { Notice, SailingVoyage } from '../useGame.ts'
import { SailingMap } from './SailingMap.tsx'
import { dockedShip, voyagePath } from './voyagePath.ts'
import { SeaMap } from './SeaMap.tsx'
import { VoyagePanel } from './VoyagePanel.tsx'

type MapScreenProps = {
  game: GameState
  sailing: SailingVoyage | undefined
  onSail: (portId: PortId) => void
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
  if (sailing) {
    return (
      <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <SailingMap key={sailing.to} voyage={sailing} onArrive={onArrive} />
      </section>
    )
  }
  const voyage =
    selectedPortId && selectedPortId !== game.portId ? planVoyage(game, selectedPortId) : undefined

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <SeaMap
        currentPortId={game.portId}
        selectedPortId={selectedPortId}
        path={voyage && voyagePath(voyage.route, voyage.from, voyage.to)}
        ship={{ ...dockedShip(game.portId), rocking: true }}
        onSelectPort={setSelectedPortId}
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
