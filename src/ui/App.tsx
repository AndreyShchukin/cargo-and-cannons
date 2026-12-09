import type { CSSProperties } from 'react'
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
  const {
    game,
    notice,
    sea,
    buy,
    sell,
    buyWorkshop,
    hearRumour,
    store,
    take,
    nextDay,
    shipyard,
    crew,
  } = useGame()
  const portId = dockedPort(game)

  return (
    <main className="themed-cursors fixed inset-0 overflow-hidden bg-stone-900" style={CURSORS}>
      <MapScreen game={game} sea={sea} notice={notice} onEnterPort={sea.openPort} />
      {sea.isPortShown && portId && (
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
          crewActions={crew}
          onBuyShip={shipyard.buy}
          onOrderShip={shipyard.order}
          onCollectShip={shipyard.collect}
          onBuyCannons={shipyard.buyCannons}
          onSellCannons={shipyard.sellCannons}
          onRepair={shipyard.repair}
          onWaitDay={nextDay}
          onClose={sea.closePort}
        />
      )}
    </main>
  )
}
