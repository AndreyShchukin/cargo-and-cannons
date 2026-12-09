import { useMemo, useState } from 'react'
import type { PortId } from '../../data/ports.ts'
import {
  dockedPort,
  planVoyage,
  toPort,
  type GameState,
  type Location,
  type MidDay,
} from '../../state/game.ts'
import type { Notice, useGame } from '../useGame.ts'
import { dockedShip, pointAlong, remainingPath, voyagePath } from './voyagePath.ts'
import { SeaMap } from './SeaMap.tsx'
import { VoyagePanel } from './VoyagePanel.tsx'
import { HoldCard } from './HoldCard.tsx'
import { PortTooltip } from './PortTooltip.tsx'
import { SeaPanel } from './SeaPanel.tsx'
import { project, unproject, type MapPoint } from './projection.ts'
import { workshopPorts } from './workshopPorts.ts'

type MapScreenProps = {
  game: GameState
  sea: ReturnType<typeof useGame>['sea']
  notice: Notice | undefined
  onEnterPort: () => void
}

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
export const MapScreen = ({ game, sea, notice, onEnterPort }: MapScreenProps) => {
  const [selected, setSelected] = useState<Location | undefined>(undefined)
  const [hoveredPortId, setHoveredPortId] = useState<PortId | undefined>(undefined)
  const [isHoldOpen, setHoldOpen] = useState(false)
  const currentPortId = dockedPort(game)
  const { voyage } = game

  const coursePath = voyage?.course.path
  const drawnCourse = useMemo(() => coursePath && voyagePath(coursePath.points), [coursePath])

  /** In port, hovering a port previews the way there until something is chosen. */
  const preview = currentPortId
    ? (selected ?? (hoveredPortId ? toPort(hoveredPortId) : undefined))
    : undefined
  const plan = selected && currentPortId ? planVoyage(game, selected) : undefined
  const previewPlan = preview && planVoyage(game, preview)

  let ship: Ship
  let path: MapPoint[] | undefined
  if (voyage && drawnCourse) {
    const { course } = voyage
    const sailed = course.sailed + sea.dayFraction * game.shipSpeed
    const progress = Math.min(1, sailed / course.path.distance)
    ship = pointAlong(drawnCourse, progress)
    path = remainingPath(drawnCourse, progress)
  } else {
    ship =
      game.location.kind === 'port'
        ? dockedShip(game.location.portId)
        : { at: project(game.location.at), heading: ANCHORED_HEADING }
    path = previewPlan ? voyagePath(previewPlan.path.points) : undefined
  }
  const target = voyage?.destination ?? selected

  /** Under way, where the player sees the ship now: a new course or the anchor starts there. */
  const midDay: MidDay | undefined = voyage
    ? { at: unproject(ship.at), milesToday: sea.dayFraction * game.shipSpeed }
    : undefined

  const choose = (destination: Location) => {
    if (currentPortId) {
      setSelected(destination)
      return
    }
    setSelected(undefined)
    sea.steer(destination, midDay)
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <SeaMap
        currentPortId={currentPortId}
        selectedPortId={portOf(target)}
        path={path}
        mark={seaMarkOf(target)}
        explored={game.explored}
        ship={ship}
        onSelectPort={(portId) => choose(toPort(portId))}
        onSeaClick={(point) => choose({ kind: 'sea', at: unproject(point) })}
        hoveredPortId={hoveredPortId}
        onHoverPort={setHoveredPortId}
        renderTooltip={(portId) => <PortTooltip game={game} portId={portId} />}
        onShipClick={() => setHoldOpen((open) => !open)}
        workshopPortIds={workshopPorts(game)}
      />
      <aside className="flex flex-col gap-6">
        {sea.justArrived && currentPortId && notice && (
          <div className="flex flex-col gap-3 rounded border border-sky-700 bg-sky-950 px-4 py-3 text-sky-100">
            <p>{notice.text}</p>
            <button
              type="button"
              onClick={onEnterPort}
              className="rounded bg-amber-500 px-4 py-2 font-semibold text-slate-900 hover:bg-amber-400"
            >
              Зайти в порт
            </button>
          </div>
        )}
        {isHoldOpen && <HoldCard player={game.player} onClose={() => setHoldOpen(false)} />}
        {currentPortId ? (
          <VoyagePanel
            game={game}
            target={selected}
            plan={plan}
            onSail={(destination) => {
              setSelected(undefined)
              sea.steer(destination)
            }}
          />
        ) : (
          <SeaPanel game={game} sea={sea} notice={notice} onAnchor={() => sea.anchor(midDay)} />
        )}
      </aside>
    </section>
  )
}
