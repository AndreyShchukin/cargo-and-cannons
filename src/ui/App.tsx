import { useState } from 'react'
import type { PortId } from '../data/ports.ts'
import { MapScreen } from './map/MapScreen.tsx'
import { PortScreen } from './PortScreen.tsx'
import { TestControls } from './TestControls.tsx'
import { useGame } from './useGame.ts'

type View = 'port' | 'map'

const VIEW_LABELS = { port: 'Порт', map: 'Карта' } as const satisfies Record<View, string>

export const App = () => {
  const { game, notice, sailing, buy, sell, nextDay, sail, arrive } = useGame()
  const [view, setView] = useState<View>('port')

  const setSail = (portId: PortId) => {
    sail(portId)
    setView('map')
  }

  const dock = () => {
    arrive()
    setView('port')
  }

  return (
    <main className="min-h-screen bg-slate-900 px-6 py-8 text-slate-200">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <TestControls currentPortId={game.portId} onGoToPort={setSail} onNextDay={nextDay} />
        <nav className="flex gap-2 border-b border-slate-700">
          {(['port', 'map'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setView(tab)}
              disabled={sailing !== undefined}
              aria-current={view === tab ? 'page' : undefined}
              className={`-mb-px border-b-2 px-4 py-2 font-medium ${
                view === tab
                  ? 'border-amber-400 text-amber-100'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {VIEW_LABELS[tab]}
            </button>
          ))}
        </nav>
        {view === 'port' ? (
          <PortScreen game={game} notice={notice} onBuy={buy} onSell={sell} />
        ) : (
          <MapScreen game={game} sailing={sailing} onSail={setSail} onArrive={dock} />
        )}
      </div>
    </main>
  )
}
