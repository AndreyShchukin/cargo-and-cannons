import { useState } from 'react'
import { dockedPort } from '../state/game.ts'
import { MapScreen } from './map/MapScreen.tsx'
import { PortScreen } from './PortScreen.tsx'
import { useGame } from './useGame.ts'

/** The whole game on one sea map; the port opens over it. */
export const App = () => {
  const { game, notice, sea, buy, sell, buyWorkshop, store, take, nextDay } = useGame()
  const [isPortOpen, setPortOpen] = useState(false)
  const portId = dockedPort(game)

  const openPort = () => {
    setPortOpen(true)
    sea.goAshore()
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-stone-900">
      <MapScreen game={game} sea={sea} notice={notice} onEnterPort={openPort} />
      {isPortOpen && portId && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-black/60 p-4">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 rounded bg-slate-900 p-6 text-slate-200">
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={nextDay}
                className="rounded bg-slate-700 px-3 py-1 text-sm text-slate-100 hover:bg-slate-600"
              >
                Чекати день у порту
              </button>
              <button
                type="button"
                onClick={() => setPortOpen(false)}
                className="rounded bg-amber-500 px-3 py-1 text-sm font-semibold text-slate-900 hover:bg-amber-400"
              >
                На мапу
              </button>
            </div>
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
          </div>
        </div>
      )}
    </main>
  )
}
