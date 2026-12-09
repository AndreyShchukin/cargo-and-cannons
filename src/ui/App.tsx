import { useState } from 'react'
import { dockedPort, type Location } from '../state/game.ts'
import { MapScreen } from './map/MapScreen.tsx'
import { PortScreen } from './PortScreen.tsx'
import { useGame } from './useGame.ts'

type View = 'port' | 'map'

const VIEW_LABELS = { port: 'Порт', map: 'Карта' } as const satisfies Record<View, string>

export const App = () => {
  const { game, notice, sailing, buy, sell, buyWorkshop, store, take, nextDay, sail, arrive } =
    useGame()
  const [view, setView] = useState<View>('port')
  const [justArrived, setJustArrived] = useState(false)

  const portId = dockedPort(game)

  const setSail = (destination: Location) => {
    sail(destination)
    setJustArrived(false)
    setView('map')
  }

  const dock = () => {
    arrive()
    setJustArrived(true)
  }

  const openView = (next: View) => {
    setView(next)
    setJustArrived(false)
  }

  return (
    <main className="min-h-screen bg-slate-900 px-6 py-8 text-slate-200">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <nav className="flex items-center gap-2 border-b border-slate-700">
          {(['port', 'map'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => openView(tab)}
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
          <span className="ml-auto text-slate-400 tabular-nums">День {game.day}</span>
          {view === 'port' && (
            <button
              type="button"
              onClick={nextDay}
              className="mb-1 rounded bg-slate-700 px-3 py-1 text-sm text-slate-100 hover:bg-slate-600"
            >
              Чекати день у порту
            </button>
          )}
        </nav>
        {view === 'port' && portId ? (
          <PortScreen
            game={game}
            portId={portId}
            notice={notice}
            onBuy={buy}
            onSell={sell}
            onBuyWorkshop={buyWorkshop}
            onStore={store}
            onTake={take}
          />
        ) : (
          <MapScreen
            game={game}
            sailing={sailing}
            onSail={setSail}
            onArrive={dock}
            arrivalNotice={justArrived ? notice : undefined}
            onEnterPort={() => openView('port')}
          />
        )}
      </div>
    </main>
  )
}
