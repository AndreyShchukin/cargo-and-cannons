import { useEffect, useState, type CSSProperties } from 'react'
import { music } from '../audio/music.ts'
import { createGame, dockedPort, type GameSetup, type GameState } from '../state/game.ts'
import { browserStorage, loadGame } from '../state/save.ts'
import { ErrandReportCard } from './ErrandReportCard.tsx'
import { StartScreen } from './StartScreen.tsx'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'
import { MapScreen } from './map/MapScreen.tsx'
import { PortScreen } from './PortScreen.tsx'
import { randomSeed, useGame } from './useGame.ts'

/** The quill and arrow pointers, handed to the stylesheet so cards and dialogs share them. */
const CURSORS = {
  '--cursor-quill': MAP_CURSOR,
  '--cursor-pick': PICK_CURSOR,
} as CSSProperties

/** First the start screen, then the game it began or carried on. */
export const App = () => {
  const [saved] = useState(() => loadGame(browserStorage()))
  const [game, setGame] = useState<GameState | undefined>(undefined)
  // The start screen gets a harbour tune; it begins with the first tap.
  useEffect(() => {
    if (!game) music.setMood('port')
  }, [game])
  if (!game)
    return (
      <StartScreen
        saved={saved}
        onContinue={() => setGame(saved)}
        onStart={(setup: GameSetup) => setGame(createGame(randomSeed(), setup))}
      />
    )
  return <GameView initial={game} />
}

/** The whole game on one sea map; the port opens over it. */
const GameView = ({ initial }: { initial: GameState }) => {
  const {
    game,
    notice,
    sea,
    buy,
    sell,
    buyToStore,
    sellFromStore,
    buyWorkshop,
    buyWarehouse,
    upgradeWarehouse,
    upgradeWorkshop,
    buyHouse,
    buyManor,
    collectRent,
    hearRumour,
    boardPassengers,
    takeErrand,
    learnSkill,
    supplyErrand,
    store,
    take,
    nextDay,
    shipyard,
    supplies,
    crew,
    bank,
    steward,
    convoy,
    errandReport,
    dismissErrandReport,
  } = useGame(initial)
  const portId = dockedPort(game)
  useEffect(() => music.setMood(portId ? 'port' : 'sea'), [portId])

  return (
    <main className="themed-cursors fixed inset-0 overflow-hidden bg-stone-900" style={CURSORS}>
      <MapScreen
        game={game}
        sea={sea}
        notice={notice}
        onEnterPort={sea.openPort}
        onLearnSkill={learnSkill}
        onDismissOfficer={crew.dismissOfficer}
        convoyActions={convoy}
      />
      {sea.isPortShown && portId && (
        <PortScreen
          game={game}
          portId={portId}
          notice={notice}
          onBuy={buy}
          onSell={sell}
          onBuyToStore={buyToStore}
          onSellFromStore={sellFromStore}
          onBuyWorkshop={buyWorkshop}
          onBuyWarehouse={buyWarehouse}
          onUpgradeWarehouse={upgradeWarehouse}
          onUpgradeWorkshop={upgradeWorkshop}
          onBuyHouse={buyHouse}
          onBuyManor={buyManor}
          onCollectRent={collectRent}
          onStore={store}
          onTake={take}
          onHearRumour={hearRumour}
          onBoardPassengers={boardPassengers}
          onTakeErrand={takeErrand}
          onSupplyErrand={supplyErrand}
          crewActions={crew}
          bankActions={bank}
          stewardActions={steward}
          convoyActions={convoy}
          onBuyConvoyShip={convoy.buyShip}
          onBuyShip={shipyard.buy}
          onOrderShip={shipyard.order}
          onCollectShip={shipyard.collect}
          onBuyCannons={shipyard.buyCannons}
          onSellCannons={shipyard.sellCannons}
          onRepair={shipyard.repair}
          supplies={supplies}
          onWaitDay={nextDay}
          onClose={sea.closePort}
        />
      )}
      {errandReport && !sea.event && !game.encounter && (
        <ErrandReportCard report={errandReport} onClose={dismissErrandReport} />
      )}
    </main>
  )
}
