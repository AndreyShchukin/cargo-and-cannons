import { isWreckPoint, wreckAt } from '../../engine/galleon.ts'
import { isOffGalleon } from '../../state/galleon.ts'
import { WreckFoundCard } from '../galleon/DivingCards.tsx'
import './chart.css'
import type { ConvoyActions } from '../fleet/fleetActions.ts'
import { FleetCard } from '../fleet/FleetCard.tsx'
import { convoySightings } from './fleetView.ts'
import type { SkillId } from '../../data/skills.ts'
import { useEffect, useMemo, useState } from 'react'
import type { PortId } from '../../data/ports.ts'
import {
  brigNow,
  dockedPort,
  planVoyage,
  toPort,
  type GameState,
  type Location,
  type MidDay,
  milesToday,
} from '../../state/game.ts'
import type { Notice, useGame } from '../useGame.ts'
import { dockedShip, pointAlong, remainingPath, voyagePath } from './voyagePath.ts'
import { SeaMap } from './SeaMap.tsx'
import { WreckTooltip } from './WreckMarker.tsx'
import { afloatWrecks, isPassedBy } from '../../engine/wrecks.ts'
import { stretchOf } from '../../engine/voyage.ts'
import type { GeoPoint } from '../../data/map.ts'
import { VoyagePanel } from './VoyagePanel.tsx'
import { ShipHold } from '../hold/ShipHold.tsx'
import { SkillTreeDialog } from './SkillTreeDialog.tsx'
import { LedgerCard } from './LedgerCard.tsx'
import { HoldingsCard, type HoldingsTab } from './HoldingsCard.tsx'
import type { OfficerRole } from '../../data/crew.ts'
import { PortTooltip } from './PortTooltip.tsx'
import { TaskCard, TasksDialog } from '../island/IslandTasks.tsx'
import { RaceDialog, RacePlaque, type RaceView } from '../regatta/RacePlaque.tsx'
import { SeaPanel } from './SeaPanel.tsx'
import { chartShift, project, unproject, type MapPoint } from './projection.ts'
import { workshopPorts } from './workshopPorts.ts'
import { townClassesOf } from '../../engine/towns.ts'
import { Hud } from './Hud.tsx'
import { hourOf } from '../dayTime.ts'
import { lastSeenMarks, npcLabel, sightedShips } from './fleetView.ts'
import { useGlide } from './useGlide.ts'
import { isInSight, sightRadiusFor } from './sight.ts'
import { NpcTooltip } from './NpcTooltip.tsx'
import { AttackPrompt } from './AttackPrompt.tsx'
import type { NpcId } from '../../data/fleet.ts'
import { SeaEventCard } from './SeaEventCard.tsx'
import { SeaEventToast } from './SeaEventToast.tsx'
import { ErrandsCard } from './ErrandsCard.tsx'
import { EncounterCard } from './EncounterCard.tsx'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { usePrefetchScenes } from '../sceneArt.ts'
import { LandingCard } from '../treasure/TreasureHunt.tsx'
import { ISLAND_POSITION } from '../../data/island.ts'
import { isIslandPoint } from '../../engine/island.ts'
import { canLandOnIsland } from '../../state/island.ts'
import type { PartyId } from '../../data/treasure.ts'
import { isOffTreasure } from '../../state/treasure.ts'

type MapScreenProps = {
  game: GameState
  sea: ReturnType<typeof useGame>['sea']
  notice: Notice | undefined
  onEnterPort: () => void
  onLearnSkill: (skill: SkillId) => void
  onDismissOfficer: (role: OfficerRole) => void
  convoyActions: ConvoyActions
  onOpenBook: () => void
  /** Opens the treasure map and relics; left out while there are none. */
  onOpenFinds: (() => void) | undefined
  onLand: (party: PartyId, midDay?: MidDay) => void
  onMoor: (midDay?: MidDay) => void
  onOpenRelics: () => void
  onOpenAchievements: () => void
  onGoAshore: (midDay?: MidDay) => void
  /** Set in a race: its plaque stands where the story's task does. */
  raceView?: RaceView | undefined
}

const ISLAND: Location = { kind: 'sea', at: ISLAND_POSITION }

const isIsland = (location: Location | undefined): boolean =>
  location?.kind === 'sea' && isIslandPoint(location.at)

type Ship = { at: MapPoint; heading: number }

/** A ship at anchor lies facing west, like ships in harbour. */
const ANCHORED_HEADING = 270

const portOf = (location: Location | undefined): PortId | undefined =>
  location?.kind === 'port' ? location.portId : undefined

const seaMarkOf = (location: Location | undefined): MapPoint | undefined =>
  location?.kind === 'sea' ? project(location.at) : undefined

/**
 * The sea map. In port, a click on a port or on open water picks where to
 * go; at sea, a click turns the ship there at once.
 */
export const MapScreen = ({
  game,
  sea,
  notice,
  onEnterPort,
  onLearnSkill,
  onDismissOfficer,
  convoyActions,
  onOpenBook,
  onOpenFinds,
  onLand,
  onMoor,
  onOpenRelics,
  onOpenAchievements,
  onGoAshore,
  raceView,
}: MapScreenProps) => {
  const race = raceView && game.regatta && { view: raceView, race: game.regatta }
  const [selected, setSelected] = useState<Location | undefined>(undefined)
  const [hoveredPortId, setHoveredPortId] = useState<PortId | undefined>(undefined)
  const [isHoldOpen, setHoldOpen] = useState(false)
  const [isCaptainOpen, setCaptainOpen] = useState(false)
  const [isLedgerOpen, setLedgerOpen] = useState(false)
  const [holdingsTab, setHoldingsTab] = useState<HoldingsTab | undefined>(undefined)
  const toggleHoldings = (tab: HoldingsTab) =>
    setHoldingsTab((open) => (open === tab ? undefined : tab))
  const [isConvoysOpen, setConvoysOpen] = useState(false)
  const [isErrandsOpen, setErrandsOpen] = useState(false)
  const [isTasksOpen, setTasksOpen] = useState(false)
  const currentPortId = dockedPort(game)
  // Escape, and the phone's Back button, fold the chart's own papers away.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      // A window over the chart answers for itself, or waits for the captain's choice.
      if (document.querySelector('[aria-modal="true"]')) return
      if (isLedgerOpen) setLedgerOpen(false)
      else if (holdingsTab) setHoldingsTab(undefined)
      else if (isConvoysOpen) setConvoysOpen(false)
      else if (isErrandsOpen) setErrandsOpen(false)
      else if (isHoldOpen) setHoldOpen(false)
      else if (selected) {
        setSelected(undefined)
        setHoveredPortId(undefined)
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isLedgerOpen, holdingsTab, isConvoysOpen, isErrandsOpen, isHoldOpen, selected])
  const { voyage } = game
  // The pictures of the port ahead come in while the ship is still at sea.
  usePrefetchScenes(portOf(voyage?.destination) ?? currentPortId)

  const coursePath = voyage?.course.path
  const townClasses = useMemo(() => townClassesOf(game.towns), [game.towns])
  const convoyShips = convoySightings(game.convoys, sea.dayFraction, game.estate.perks)
  const drawnCourse = useMemo(() => coursePath && voyagePath(coursePath.points), [coursePath])

  /** In port, hovering a port previews the way there until something is chosen. */
  const preview = currentPortId
    ? (selected ?? (hoveredPortId ? toPort(hoveredPortId) : undefined))
    : undefined
  const previewPlan = preview && planVoyage(game, preview)
  const plan = selected ? previewPlan : undefined

  let ship: Ship
  let path: MapPoint[] | undefined
  /** The sea the ship has crossed since dawn: wreckage on it is already aboard. */
  let trackSoFar: GeoPoint[] = []
  if (voyage && drawnCourse) {
    const { course } = voyage
    const sailed = course.sailed + sea.dayFraction * milesToday(game)
    trackSoFar = stretchOf(course.path, course.sailed, Math.min(sailed, course.path.distance))
    const progress = Math.min(1, sailed / course.path.distance)
    // Past the Pacific edge the ship comes back onto the chart from the other side, her course with her.
    const { at, heading } = pointAlong(drawnCourse, progress)
    const shift = chartShift(at.x)
    ship = { at: { x: at.x + shift, y: at.y }, heading }
    path = remainingPath(drawnCourse, progress).map(({ x, y }) => ({ x: x + shift, y }))
  } else {
    ship =
      game.location.kind === 'port'
        ? dockedShip(game.location.portId)
        : { at: project(game.location.at), heading: ANCHORED_HEADING }
    path = previewPlan ? voyagePath(previewPlan.path.points) : undefined
  }
  const target = voyage?.destination ?? selected
  const hour = hourOf(sea.dayFraction)
  const sightRadius = sightRadiusFor(game.career, ship.at)
  const npcs = useGlide(sightedShips(game.fleet, ship.at, sea.dayFraction, sightRadius))
  const brigAt = brigNow(game, sea.dayFraction)
  const brig =
    brigAt && isInSight(project(brigAt), ship.at, sightRadius) ? project(brigAt) : undefined
  const lastSeen = lastSeenMarks(game, npcs)
  const wrecks = afloatWrecks(game.wrecks, game.day).filter(
    (wreck) => isInSight(project(wreck.at), ship.at, sightRadius) && !isPassedBy(wreck, trackSoFar),
  )

  /** Under way, where the player sees the ship now: a new course or the anchor starts there. */
  const midDay: MidDay | undefined = voyage
    ? { at: unproject(ship.at), milesToday: sea.dayFraction * milesToday(game) }
    : undefined

  const [attackTarget, setAttackTarget] = useState<NpcId | undefined>(undefined)
  // A ship picked out on the map stops the clock until her card is closed.
  const { holdClock } = sea
  /** Off the shore on the treasure map: the lookout says so once, and again only after leaving it. */
  const isOffShore = isOffTreasure(game, unproject(ship.at)) && !game.chase && !voyage?.drifting
  const [isLandingShut, setLandingShut] = useState(false)
  if (!isOffShore && isLandingShut) setLandingShut(false)
  const isLandingShown =
    isOffShore &&
    !isLandingShut &&
    !game.wonders?.dig &&
    !game.encounter &&
    !sea.isInTrouble &&
    attackTarget === undefined
  const { galleon } = game.wonders ?? {}
  const galleonPlace: Location | undefined = galleon && { kind: 'sea', at: wreckAt(galleon) }
  const isGalleonTarget = (location: Location | undefined): boolean =>
    galleon !== undefined && location?.kind === 'sea' && isWreckPoint(location.at)
  /** Over the sunken galleon: the card offers the bell once, and again only after leaving her. */
  const isOverGalleon =
    isOffGalleon(game, unproject(ship.at)) &&
    !galleon?.isMoored &&
    !game.chase &&
    !voyage?.drifting
  const [isWreckShut, setWreckShut] = useState(false)
  if (!isOverGalleon && isWreckShut) setWreckShut(false)
  const isWreckShown =
    isOverGalleon &&
    !isWreckShut &&
    !game.encounter &&
    !sea.isInTrouble &&
    attackTarget === undefined
  useEffect(() => {
    holdClock(attackTarget !== undefined || isLandingShown || isWreckShown || isTasksOpen)
    return () => holdClock(false)
  }, [attackTarget, isLandingShown, isWreckShown, isTasksOpen, holdClock])

  const isOffTheIsland = canLandOnIsland(game, unproject(ship.at))

  const choose = (destination: Location) => {
    if (currentPortId) {
      setSelected(destination)
      return
    }
    setSelected(undefined)
    sea.steer(destination, midDay)
  }

  return (
    <section className="chart-screen relative h-full w-full">
      <SeaMap
        isStill={sea.isPortShown}
        onOpenBook={onOpenBook}
        onOpenFinds={onOpenFinds}
        currentPortId={currentPortId}
        selectedPortId={portOf(target)}
        path={path}
        // On a chase the course follows the quarry herself: no meeting point is marked.
        mark={game.chase || isIsland(target) || isGalleonTarget(target) ? undefined : seaMarkOf(target)}
        sightRadius={sightRadius}
        ship={{ ...ship, type: game.ship.type }}
        onSelectPort={(portId) =>
          portId === currentPortId ? onEnterPort() : choose(toPort(portId))
        }
        onSeaClick={(point) => choose({ kind: 'sea', at: unproject(point) })}
        isIslandSelected={isIsland(target)}
        townName={game.island?.village?.name}
        onPickIsland={
          game.island &&
          (() => (isOffTheIsland && !voyage ? onGoAshore() : choose(ISLAND)))
        }
        galleon={galleon && wreckAt(galleon)}
        isGalleonSelected={isGalleonTarget(target)}
        onPickGalleon={() => {
          if (isOverGalleon && !voyage) setWreckShut(false)
          else if (galleonPlace) choose(galleonPlace)
        }}
        hoveredPortId={hoveredPortId}
        onHoverPort={setHoveredPortId}
        renderTooltip={(portId) => <PortTooltip game={game} portId={portId} />}
        onShipClick={() => setHoldOpen((open) => !open)}
        workshopPortIds={workshopPorts(game)}
        townClasses={townClasses}
        brig={brig}
        convoys={convoyShips}
        npcs={npcs}
        npcLabel={npcLabel}
        // Nobody fights in a race.
        {...(!game.regatta && { onPickNpc: setAttackTarget })}
        battles={game.seaBattles
          .map(({ at }) => project(at))
          .filter((at) => isInSight(at, ship.at, sightRadius))}
        wrecks={wrecks.map(({ id, size, at }) => ({ id, size, at: project(at) }))}
        lastSeen={lastSeen}
        onPickLastSeen={(id) => {
          const seen = lastSeen.find((one) => one.id === id)
          if (seen) choose({ kind: 'sea', at: unproject(seen.at) })
        }}
        onPickWreck={(id) => {
          const wreck = wrecks.find((one) => one.id === id)
          if (wreck) choose({ kind: 'sea', at: wreck.at })
        }}
        renderWreckTooltip={(id) => {
          const wreck = wrecks.find((one) => one.id === id)
          return wreck && <WreckTooltip wreck={wreck} day={game.day} />
        }}
        renderNpcTooltip={(id) => {
          const npc = game.fleet.find((ship) => ship.id === id)
          return npc && <NpcTooltip ship={npc} />
        }}
      />
      <Hud
        game={game}
        portId={currentPortId}
        isHoldOpen={isHoldOpen}
        onToggleHold={() => setHoldOpen((open) => !open)}
        isCaptainOpen={isCaptainOpen}
        onToggleCaptain={() => setCaptainOpen((open) => !open && !game.regatta)}
        isLedgerOpen={isLedgerOpen}
        onToggleLedger={() => setLedgerOpen((open) => !open)}
        isCrewOpen={holdingsTab === 'people'}
        onToggleCrew={() => toggleHoldings('people')}
        isHoldingsOpen={holdingsTab !== undefined}
        onToggleHoldings={() => toggleHoldings('ports')}
        isConvoysOpen={isConvoysOpen}
        onToggleConvoys={() => setConvoysOpen((open) => !open)}
        isErrandsOpen={isErrandsOpen}
        onToggleErrands={() => setErrandsOpen((open) => !open)}
        onOpenPort={onEnterPort}
        clock={sea}
        hour={hour}
      />
      {isCaptainOpen && (
        <SkillTreeDialog
          game={game}
          onLearn={onLearnSkill}
          onOpenRelics={onOpenRelics}
          onOpenAchievements={onOpenAchievements}
          onClose={() => setCaptainOpen(false)}
        />
      )}
      {isLedgerOpen && (
        <div className="chart-popup absolute top-[calc(var(--hud-right-bottom,4.5rem)+0.5rem)] right-2 left-2 z-10 sm:right-3 sm:left-auto sm:w-80">
          <LedgerCard ledger={game.ledger ?? []} onClose={() => setLedgerOpen(false)} />
        </div>
      )}
      {holdingsTab && (
        <div className={`chart-popup absolute top-[calc(var(--hud-right-bottom,4.5rem)+0.5rem)] right-2 left-2 z-10 sm:right-3 sm:left-auto ${holdingsTab === 'money' ? 'sm:w-96' : 'sm:w-[min(46rem,calc(100%-1.5rem))]'}`}>
          <HoldingsCard
            game={game}
            tab={holdingsTab}
            onTab={setHoldingsTab}
            onDismissOfficer={onDismissOfficer}
            onOpenFleet={() => {
              setHoldingsTab(undefined)
              setConvoysOpen(true)
            }}
            onGoTo={(portId) => {
              setHoldingsTab(undefined)
              if (portId === currentPortId) onEnterPort()
              else choose(toPort(portId))
            }}
            onClose={() => setHoldingsTab(undefined)}
          />
        </div>
      )}
      {isConvoysOpen && (
        <div className="chart-popup absolute top-[calc(var(--hud-right-bottom,4.5rem)+0.5rem)] right-2 left-2 z-10 sm:right-3 sm:left-auto sm:w-[min(46rem,calc(100%-1.5rem))]">
          <FleetCard game={game} actions={convoyActions} onClose={() => setConvoysOpen(false)} />
        </div>
      )}
      {isErrandsOpen && (
        <div className="chart-popup absolute top-[calc(var(--hud-right-bottom,4.5rem)+0.5rem)] right-2 left-2 z-10 sm:right-3 sm:left-auto sm:w-96">
          <ErrandsCard game={game} onClose={() => setErrandsOpen(false)} />
        </div>
      )}
      {isHoldOpen && (
        <div className="chart-popup chart-popup-left absolute top-[calc(var(--hud-left-bottom,4.5rem)+0.5rem)] left-2 z-10 w-[27rem] short:w-[36rem] max-w-[calc(100%-1rem)] sm:left-3">
          <ShipHold player={game.player} daysAtSea={game.daysAtSea} onClose={() => setHoldOpen(false)} />
        </div>
      )}
      <aside className="chart-voyage pointer-events-none absolute bottom-3 left-3 flex w-80 max-w-[calc(100%-1.5rem)] flex-col gap-3">
        {sea.justArrived && currentPortId && notice && (
          <div className={`chart-note ${PARCHMENT_CARD} pointer-events-auto flex flex-col gap-3 px-4 py-3`}>
            <p className="font-serif">{notice.text}</p>
            <button type="button" onClick={onEnterPort} className={SEAL_BUTTON}>
              Зайти в порт
            </button>
          </div>
        )}
        {!(currentPortId && selected) &&
          (race ? (
            <RacePlaque game={game} {...race} onOpen={() => setTasksOpen(true)} />
          ) : (
            <TaskCard game={game} onOpen={() => setTasksOpen(true)} />
          ))}
        <div
          className={`chart-paper ${PARCHMENT_CARD} ${currentPortId && !selected ? 'chart-guide' : 'pointer-events-auto'} overflow-y-auto px-4 py-3`}
        >
          {currentPortId ? (
            <VoyagePanel
              game={game}
              target={selected}
              onClear={() => {
                setSelected(undefined)
                setHoveredPortId(undefined)
              }}
              plan={plan}
              onSail={(destination) => {
                setSelected(undefined)
                sea.steer(destination)
              }}
            />
          ) : (
            <SeaPanel
              game={game}
              sea={sea}
              notice={notice}
              onAnchor={() => sea.anchor(midDay)}
              onGoAshore={isOffTheIsland ? () => onGoAshore(midDay) : undefined}
              onLand={isOffShore ? () => setLandingShut(false) : undefined}
              onDive={isOverGalleon ? () => setWreckShut(false) : undefined}
            />
          )}
        </div>
      </aside>
      {isTasksOpen && race && !sea.isInTrouble && (
        <RaceDialog game={game} {...race} onClose={() => setTasksOpen(false)} />
      )}
      {isTasksOpen && !race && !sea.isInTrouble && !game.encounter && (
        <TasksDialog
          game={game}
          onSailTo={(place) => {
            setTasksOpen(false)
            choose(place)
          }}
          onEnterPort={() => {
            setTasksOpen(false)
            onEnterPort()
          }}
          onClose={() => setTasksOpen(false)}
        />
      )}
      {attackTarget && !sea.isInTrouble && !game.encounter && (
        <AttackPrompt
          game={game}
          target={attackTarget}
          onCancel={() => setAttackTarget(undefined)}
          onAttack={() => {
            setAttackTarget(undefined)
            setSelected(undefined)
            sea.attack(attackTarget, midDay)
          }}
        />
      )}
      {isLandingShown && (
        <LandingCard
          game={game}
          onLand={(party) => onLand(party, midDay)}
          onClose={() => setLandingShut(true)}
        />
      )}
      {isWreckShown && galleon && (
        <WreckFoundCard
          galleon={galleon}
          onMoor={() => onMoor(midDay)}
          onClose={() => setWreckShut(true)}
        />
      )}
      {sea.luckyEvent && !sea.isInTrouble && !game.encounter && (
        <SeaEventToast
          key={sea.luckyEvent.seq}
          event={sea.luckyEvent.event}
          shipType={game.ship.type}
          onClose={sea.dismissLuckyEvent}
        />
      )}
      {sea.event && (
        <SeaEventCard event={sea.event} shipType={game.ship.type} onClose={sea.dismissEvent} />
      )}
      {!sea.isInTrouble && game.encounter && (
        <EncounterCard game={game} encounter={game.encounter} actions={sea.pirates} />
      )}
    </section>
  )
}
