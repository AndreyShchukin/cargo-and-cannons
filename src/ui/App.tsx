import { AchievementsDialog } from './achievements/AchievementsDialog.tsx'
import { AchievementToast } from './achievements/AchievementToast.tsx'
import { useCallback, useRef, useState, type CSSProperties } from 'react'
import { useSoundscape } from '../audio/soundscape.ts'
import { createGame, dockedPort, endingNow, type GameSetup, type GameState } from '../state/game.ts'
import { browserStorage, readSave } from '../state/save.ts'
import { EncyclopediaBook, type Place } from './encyclopedia/EncyclopediaBook.tsx'
import { ErrandReportCard } from './ErrandReportCard.tsx'
import { DivingCard } from './galleon/DivingCards.tsx'
import { KrakenMeeting } from './kraken/KrakenMeeting.tsx'
import { StormMeeting } from './storm/StormMeeting.tsx'
import { DutchmanMeeting } from './dutchman/DutchmanMeeting.tsx'
import { isDutchmanNear } from '../engine/dutchman.ts'
import { lettersDueHere } from '../state/dutchman.ts'
import { WhaleMeeting } from './whale/WhaleMeeting.tsx'
import { isOffGalleon } from '../state/galleon.ts'
import { LevelUpDialog } from './map/LevelUpDialog.tsx'
import { SkillTreeDialog } from './map/SkillTreeDialog.tsx'
import { FindsDialog, FoundMapCard } from './treasure/FindsDialog.tsx'
import { DigCard } from './treasure/TreasureHunt.tsx'
import { HaveLeft } from './island/whoIsLeft.ts'
import { IslandScreen } from './island/IslandScreen.tsx'
import { LetterCard } from './island/LetterCard.tsx'
import { Arrival } from './story/Arrival.tsx'
import { letterHere } from '../state/island.ts'
import { StartScreen } from './StartScreen.tsx'
import { enterRace, ranked, readBook } from '../state/regattaBook.ts'
import type { Leader } from './regatta/leader.ts'
import { RegattaFinish } from './regatta/RegattaFinish.tsx'
import { RegattaHarbour } from './regatta/RegattaHarbour.tsx'
import { MAP_CURSOR, PICK_CURSOR } from './map/cursors.ts'
import { MapScreen } from './map/MapScreen.tsx'
import { PrisonCard } from './PrisonCard.tsx'
import { PortScreen } from './PortScreen.tsx'
import { CaptainColours } from './ships/shipLooks.ts'
import { flagOf } from '../state/freeCity.ts'
import { randomSeed, useGame } from './useGame.ts'
import type { SkillId } from '../data/skills.ts'

/** The quill and arrow pointers, handed to the stylesheet so cards and dialogs share them. */
const CURSORS = {
  '--cursor-quill': MAP_CURSOR,
  '--cursor-pick': PICK_CURSOR,
} as CSSProperties

/** First the start screen, then the game it began or carried on. */
export const App = () => {
  const [{ game: saved, warning }] = useState(() => readSave(browserStorage()))
  const [game, setGame] = useState<GameState | undefined>(undefined)
  /** A game just begun: the captain is told where the first voyage ended. */
  /** The weekly regatta: its harbour, or a race under way; the captain's own voyage waits. */
  const [isAtRegatta, setAtRegatta] = useState(false)
  const [race, setRace] = useState<GameState | undefined>(undefined)
  const [leader, setLeader] = useState<Leader | undefined>(undefined)
  const sailRace = useCallback((next: GameState, ahead?: Leader) => {
    setRace(next)
    setLeader(ahead)
  }, [])
  const toHarbour = useCallback(() => setRace(undefined), [])
  const [begun, setBegun] = useState<GameState | undefined>(undefined)
  const setOut = useCallback(() => setGame(begun), [begun])
  const landfall = begun && dockedPort(begun)
  if (begun && landfall && !game)
    return (
      <>
        <CabinSound />
        <Arrival game={begun} portId={landfall} onDone={setOut} />
      </>
    )
  if (isAtRegatta && race)
    return (
      <GameView
        key={`${race.regatta?.week}/${race.regatta?.attempt}`}
        initial={race}
        onLeaveRace={toHarbour}
        onRaceAgain={sailRace}
        raceLeader={leader}
      />
    )
  if (isAtRegatta)
    return (
      <>
        <CabinSound />
        <RegattaHarbour
          names={saved ? { captainName: saved.captain.name, shipName: saved.captain.shipName } : {}}
          onSail={sailRace}
          onBack={() => setAtRegatta(false)}
        />
      </>
    )
  if (!game)
    return (
      <>
        <CabinSound />
        <StartScreen
          saved={saved}
          onContinue={() => setGame(saved)}
          onRegatta={() => setAtRegatta(true)}
          onStart={(setup: GameSetup) => setBegun(createGame(randomSeed(), setup))}
        />
        {warning && <SaveWarning text={LOAD_WARNING[warning]} />}
      </>
    )
  return <GameView initial={game} />
}

/** The start screen gets a harbour tune and the sea outside the window; they begin with the first tap. */
const CabinSound = () => {
  useSoundscape('ground', 'cabin')
  return null
}

const LOAD_WARNING = {
  recovered: 'Останній запис пошкоджено. Можна продовжити з попереднього збереження.',
  damaged: 'Збереження не вдалося прочитати. Нова гра замінить його.',
  unavailable: 'Сховище браузера недоступне. Прогрес може не зберегтися.',
}

const SaveWarning = ({ text, retry }: { text: string; retry?: () => void }) => {
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div
      role="alert"
      className="fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 z-[100] flex w-max max-w-[96vw] -translate-x-1/2 items-center gap-2 rounded border border-amber-500 bg-stone-900 px-3 text-sm text-amber-50 shadow-lg"
    >
      {!collapsed && <span>{text}</span>}
      {retry && !collapsed && (
        <button type="button" className="min-h-11 shrink-0 font-bold text-amber-200 underline" onClick={retry}>
          Спробувати знову
        </button>
      )}
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Показати попередження' : 'Згорнути попередження'}
        className="min-h-11 min-w-11 text-lg"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? '⚠' : '×'}
      </button>
    </div>
  )
}

type GameViewProps = {
  initial: GameState
  /** Set in a race: back to the regatta's harbour, and straight into another race. */
  onLeaveRace?: () => void
  onRaceAgain?: (race: GameState, leader?: Leader) => void
  /** The first of the shared table when the race began. */
  raceLeader?: Leader | undefined
}

/** The whole game on one sea map; the port opens over it. */
const GameView = ({ initial, onLeaveRace, onRaceAgain, raceLeader }: GameViewProps) => {
  const {
    game,
    saveFailed,
    retrySave,
    notice,
    sea,
    buy,
    sell,
    smugglingConfirmed,
    buyToStore,
    sellFromStore,
    buyWorkshop,
    buyWarehouse,
    upgradeWarehouse,
    upgradeWorkshop,
    buyHouse,
    buyManor,
    collectRent,
    buyLicence,
    makeAmends,
    buyPardon,
    hearRumour,
    takeBarDeal,
    takeWagerPrize,
    tavernGame,
    boardPassengers,
    takeErrand,
    learnSkill,
    achievements,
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
    levelsGained,
    dismissLevelUp,
    leavePrison,
    isReading,
    setReading,
    treasure,
    kraken,
    galleon,
    whale,
    storm,
    dutchman,
    island,
    finishRace,
  } = useGame(initial)
  const { regatta } = game
  /** The week's other races, as they stood when this one began. */
  const [raceBook] = useState(
    () => initial.regatta && readBook(browserStorage(), initial.regatta.week),
  )
  /** The skill window opened from the new-level card, on the skill tapped there if any. */
  const [skillsFromLevelUp, setSkillsFromLevelUp] = useState<{ skill: SkillId | undefined }>()
  const [bookPlace, setBookPlace] = useState<Place | undefined>(undefined)
  /** The button that opened the book gets the focus back when a key closes it. */
  const bookOpener = useRef<HTMLElement | null>(null)
  const openBook = () => {
    bookOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setReading(true)
  }
  const closeBook = useCallback(
    (byKeyboard: boolean) => {
      setReading(false)
      if (byKeyboard) requestAnimationFrame(() => bookOpener.current?.focus())
    },
    [setReading],
  )
  const hasFinds =
    game.wonders?.map !== undefined ||
    game.wonders?.galleon !== undefined ||
    game.wonders?.dutchman?.stage === 'carrying' ||
    (game.career.relics?.length ?? 0) > 0
  const portId = dockedPort(game)
  const isDiving = game.wonders?.galleon?.isMoored === true && !game.voyage && isOffGalleon(game)
  /** A rare adventure is going on, and lesser news waits. */
  const isBusy =
    game.wonders?.kraken !== undefined ||
    game.wonders?.whale !== undefined ||
    isDutchmanNear(game.wonders?.dutchman) ||
    lettersDueHere(game) !== undefined ||
    isDiving
  /** A letter from the island waits until nothing else speaks to the captain. */
  const letter =
    errandReport || sea.isInTrouble || game.encounter || isBusy || game.prison || treasure.isMapFound
      ? undefined
      : letterHere(game)
  /** Something else holds the captain's eye: the card of an achievement waits for it to end. */
  const isSpeaking =
    isBusy ||
    isReading ||
    sea.isInTrouble ||
    game.encounter !== undefined ||
    game.prison !== undefined ||
    errandReport !== undefined ||
    letter !== undefined ||
    treasure.isMapFound ||
    game.wonders?.dig !== undefined
  const { earned, setShown: setAchievementsShown } = achievements
  const closeAchievements = useCallback(() => setAchievementsShown(false), [setAchievementsShown])
  useSoundscape('ground', portId ? 'quay' : 'sea')

  // The last day's news is read first, then the race is summed up.
  if (regatta?.isOver && raceBook && onLeaveRace && onRaceAgain && !sea.event)
    return (
      <div style={CURSORS}>
        <RegattaFinish
          game={game}
          race={regatta}
          book={enterRace(raceBook, game)}
          onHarbour={onLeaveRace}
          onAgain={onRaceAgain}
        />
        {saveFailed && <SaveWarning text="Заїзд не збережено. Не закривай гру." retry={retrySave} />}
      </div>
    )

  const screens = (
    <main className="themed-cursors fixed inset-0 overflow-hidden bg-stone-900" style={CURSORS}>
      {saveFailed && <SaveWarning text="Прогрес не збережено. Не закривай гру." retry={retrySave} />}
      <div className="contents" inert={isReading}>
        <MapScreen
          game={game}
          sea={sea}
          notice={notice}
          onEnterPort={sea.openPort}
          onLearnSkill={learnSkill}
          onDismissOfficer={crew.dismissOfficer}
          convoyActions={convoy}
          onOpenBook={openBook}
          onOpenFinds={hasFinds ? () => treasure.setFindsShown('all') : undefined}
          onLand={treasure.land}
          onMoor={galleon.moor}
          onOpenRelics={() => treasure.setFindsShown('relics')}
          onOpenAchievements={() => achievements.setShown(true)}
          onGoAshore={island.land}
          raceView={
            raceBook &&
            onLeaveRace && {
              best: ranked(raceBook.attempts)[0],
              leader: raceLeader,
              onLeave: onLeaveRace,
              onFinish: finishRace,
            }
          }
        />
        {sea.isPortShown && portId && (
          <PortScreen
            game={game}
            portId={portId}
            notice={notice}
            smugglingConfirmed={smugglingConfirmed}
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
            onBuyLicence={buyLicence}
            onMakeAmends={makeAmends}
            onBuyPardon={buyPardon}
            onGetSeal={island.getSeal}
            onStore={store}
            onTake={take}
            onHearRumour={hearRumour}
            gameActions={tavernGame}
            onBoardPassengers={boardPassengers}
            onBoardSettlers={island.boardSettlers}
            onTakeErrand={takeErrand}
            onSupplyErrand={supplyErrand}
            onPayPilot={treasure.payPilot}
            onPayDiver={galleon.payDiver}
            onBarDeal={takeBarDeal}
            onCollectWager={takeWagerPrize}
            onTellTale={island.tellTale}
            onAnswerSaldana={island.answerSaldana}
            onSellAmbergris={whale.sellAmbergris}
            onSellRelic={treasure.sellRelic}
            crewActions={crew}
            bankActions={bank}
            stewardActions={steward}
            convoyActions={convoy}
            onBuyConvoyShip={convoy.buyShip}
            onBuyShip={shipyard.buy}
            onOrderShip={shipyard.order}
            onCollectShip={shipyard.collect}
            onCollectShipForFleet={convoy.collectOrder}
            onBuyCannons={shipyard.buyCannons}
            onSellCannons={shipyard.sellCannons}
            onRepair={shipyard.repair}
            supplies={supplies}
            onWaitDay={nextDay}
            isReading={isReading}
            onOpenBook={openBook}
            onClose={sea.closePort}
          />
        )}
        {island.isShown && game.island && (
          <HaveLeft value={endingNow(game)?.kind === 'governor'}>
            <IslandScreen
              game={game}
              island={game.island}
              news={island.news}
              onGiveGrain={island.giveGrain}
              onBuild={island.build}
              onTakeWood={island.takeWood}
              village={island.village}
              onLeave={island.leave}
            />
          </HaveLeft>
        )}
        {letter && (
          <LetterCard letter={letter} island={game.island} onRead={island.readLetter} />
        )}
        {game.prison && <PrisonCard game={game} prison={game.prison} onLeave={leavePrison} />}
        {errandReport && !sea.isInTrouble && !game.encounter && !game.prison && (
          <ErrandReportCard report={errandReport} onClose={dismissErrandReport} />
        )}
        {game.wonders?.dig && !game.encounter && (
          <DigCard game={game} onDig={treasure.dig} onBoard={treasure.board} />
        )}
        {treasure.isMapFound && game.wonders?.map && !errandReport && !sea.isInTrouble && !game.encounter && (
          <FoundMapCard map={game.wonders.map} onClose={treasure.dismissFound} />
        )}
        <StormMeeting game={game} actions={storm} />
        {!sea.isInTrouble && !game.encounter && !errandReport && (
          <>
            <KrakenMeeting game={game} actions={kraken} />
            <WhaleMeeting game={game} actions={whale} />
            {!game.prison && <DutchmanMeeting game={game} actions={dutchman} />}
            {isDiving && <DivingCard game={game} actions={galleon} />}
          </>
        )}
        {levelsGained > 0 && !isBusy && !island.isShown && !letter && !errandReport && !treasure.isMapFound && !sea.isInTrouble && !game.encounter && !game.prison && (
          <LevelUpDialog
            game={game}
            levelsGained={levelsGained}
            onOpenSkills={(skill) => {
              dismissLevelUp()
              setSkillsFromLevelUp({ skill })
            }}
            onClose={dismissLevelUp}
          />
        )}
        {skillsFromLevelUp && (
          <SkillTreeDialog
            game={game}
            initialSkill={skillsFromLevelUp.skill}
            onOpenRelics={() => treasure.setFindsShown('relics')}
            onOpenAchievements={() => achievements.setShown(true)}
            onLearn={learnSkill}
            onClose={() => setSkillsFromLevelUp(undefined)}
          />
        )}
        {treasure.findsShown && (
          <FindsDialog
            game={game}
            isRelicsOnly={treasure.findsShown === 'relics'}
            onDrop={treasure.drop}
            onDropGalleon={galleon.drop}
            onDropLetters={dutchman.drop}
            onSellRelic={treasure.sellRelic}
            onClose={() => treasure.setFindsShown(undefined)}
          />
        )}
        {achievements.isShown && (
          <AchievementsDialog
            game={game}
            onClaim={achievements.claim}
            onClaimAll={achievements.claimAll}
            onClose={closeAchievements}
          />
        )}
        {earned && !achievements.isShown && !isSpeaking && levelsGained === 0 && (
          <AchievementToast
            key={earned}
            game={game}
            id={earned}
            onClaim={() => achievements.claim(earned)}
            onClose={achievements.dismissEarned}
          />
        )}
      </div>
      {isReading && (
        <EncyclopediaBook place={bookPlace} onTurn={setBookPlace} onClose={closeBook} />
      )}
    </main>
  )
  return <CaptainColours value={flagOf(game)}>{screens}</CaptainColours>
}
