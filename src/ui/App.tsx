import { useCallback, useState } from 'react'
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

  const { goAshore } = sea
  const closePort = useCallback(() => {
    setPortOpen(false)
    goAshore()
  }, [goAshore])

  /** Coming into port opens it at once; the player can still close it and stay on the map. */
  const isPortShown = portId !== undefined && (isPortOpen || sea.justArrived)

  return (
    <main className="fixed inset-0 overflow-hidden bg-stone-900">
      <MapScreen game={game} sea={sea} notice={notice} onEnterPort={openPort} />
      {isPortShown && portId && (
        <PortScreen
          game={game}
          portId={portId}
          notice={notice}
          onBuy={buy}
          onSell={sell}
          onBuyWorkshop={buyWorkshop}
          onStore={store}
          onTake={take}
          onWaitDay={nextDay}
          onClose={closePort}
        />
      )}
    </main>
  )
}
