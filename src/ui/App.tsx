import { useCallback, useState, type CSSProperties } from 'react'
import { dockedPort } from '../state/game.ts'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'
import { MapScreen } from './map/MapScreen.tsx'
import { PortScreen } from './PortScreen.tsx'
import { useGame } from './useGame.ts'

/** The quill and anchor pointers, handed to the stylesheet so cards and dialogs share them. */
const CURSORS = {
  '--cursor-quill': MAP_CURSOR,
  '--cursor-pick': PICK_CURSOR,
} as CSSProperties

/** The whole game on one sea map; the port opens over it. */
export const App = () => {
  const { game, notice, sea, buy, sell, buyWorkshop, hearRumour, store, take, nextDay } = useGame()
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
    <main className="themed-cursors fixed inset-0 overflow-hidden bg-stone-900" style={CURSORS}>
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
          onHearRumour={hearRumour}
          onWaitDay={nextDay}
          onClose={closePort}
        />
      )}
    </main>
  )
}
