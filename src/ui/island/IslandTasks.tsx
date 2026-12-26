import { useMemo } from 'react'
import { ISLAND_POSITION } from '../../data/island.ts'
import { MEETING_PORT } from '../../data/saldana.ts'
import { PORTS } from '../../data/ports.ts'
import { ageOf } from '../../engine/island.ts'
import {
  canSupplyIsland,
  dockedPort,
  planVoyage,
  type GameState,
  type Location,
} from '../../state/game.ts'
import {
  islandTasks,
  sellersOf,
  type IslandTask,
  type Load,
  type Seller,
} from '../../state/islandTask.ts'
import { formatDays } from '../format.ts'
import { INK_BUTTON, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { CloseButton, Overlay } from '../treasure/Overlay.tsx'
import { BellMark, EpochTrack, SupplyBar, TentMark } from './IslandParts.tsx'
import { goodAmount } from './islandText.ts'
import { aimOf, GREAT_AIM, taskNote, taskReason, taskTitle } from './taskText.ts'

const ISLAND: Location = { kind: 'sea', at: ISLAND_POSITION }

type TaskCardProps = { game: GameState; onOpen: () => void }

/** On the map, in port and at sea: the story's next step, always in sight. */
export const TaskCard = ({ game, onOpen }: TaskCardProps) => {
  const [task] = islandTasks(game)
  const Mark = game.island?.village ? BellMark : TentMark
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className={`island-task ${PARCHMENT_CARD} pointer-events-auto`}
    >
      <Mark className="h-8 w-7 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-xs leading-tight text-amber-900 short:sr-only">
          Завдання
        </span>
        <strong className="block truncate">{taskTitle(task)}</strong>
        <small className="block truncate text-stone-700">{taskNote(task)}</small>
      </span>
      <span aria-hidden="true" className="shrink-0 text-xl leading-none text-amber-900">
        ›
      </span>
    </button>
  )
}

type TasksDialogProps = {
  game: GameState
  onSailTo: (place: Location) => void
  /** Opens the port the ship lies in. */
  onEnterPort: () => void
  onClose: () => void
}

/** Everything there is to do for the island: the next step in full, the rest in short. */
export const TasksDialog = ({ game, onSailTo, onEnterPort, onClose }: TasksDialogProps) => {
  const [first, ...rest] = islandTasks(game)
  const { island } = game
  const age = island ? ageOf(island) : 0
  const way = island && planVoyage(game, ISLAND)
  return (
    <Overlay titleId="tasks-title" onClose={onClose} className="max-w-xl gap-3 short:max-w-3xl">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="tasks-title" className="text-2xl leading-tight font-bold text-stone-900">
            Справи острова
          </h2>
          <p className="font-sans text-sm text-stone-700">{GREAT_AIM}</p>
        </div>
        <CloseButton onClose={onClose} />
      </header>
      {island && (
        <section className="flex flex-col gap-2">
          <EpochTrack now={age} className="short:hidden" />
          <p className="font-sans text-sm text-stone-700 sm:text-center short:text-left!">
            <span className="font-semibold text-stone-900">Зараз:</span> {aimOf(game, age)}
          </p>
        </section>
      )}
      <MainTask task={first} game={game} onSailTo={onSailTo} onEnterPort={onEnterPort} />
      {way && (
        <button
          type="button"
          onClick={() => onSailTo(ISLAND)}
          className={`${SEAL_BUTTON} min-h-11 shrink-0`}
        >
          Курс на острів, {formatDays(way.days)}
        </button>
      )}
      {rest.length > 0 && (
        <section>
          <h3 className="font-bold text-stone-900">Далі</h3>
          <ul className="divide-y divide-amber-900/20 font-sans">
            {rest.map((task) => (
              <li key={keyOf(task)} className="flex flex-wrap justify-between gap-x-4 py-2">
                <span className="font-semibold text-stone-900">{taskTitle(task)}</span>
                <span className="text-sm leading-6 text-stone-700">{taskNote(task)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Overlay>
  )
}

const keyOf = (task: IslandTask): string =>
{
  if ('building' in task) return `${task.kind}-${task.building}`
  return task.kind === 'seal' ? `seal-${task.crown}` : task.kind
}

type MainTaskProps = {
  task: IslandTask
  game: GameState
  onSailTo: (place: Location) => void
  onEnterPort: () => void
}

const FLEET_HINT =
  'Це може робити й твій флот: відкрий «Флот» на карті, обери корабель і «Припаси на острів».'

const MainTask = ({ task, game, onSailTo, onEnterPort }: MainTaskProps) => {
  const loads = 'loads' in task ? task.loads : []
  return (
    <section className="flex flex-col gap-3 rounded border border-amber-900/30 bg-[#fbf5e4] px-3.5 py-3 font-sans">
      <div>
        <h3 className="font-serif text-xl font-bold text-stone-900">{taskTitle(task)}</h3>
        <p className="text-stone-700">{taskReason(task)}</p>
        {task.kind === 'bread' && canSupplyIsland(game) && (
          <p className="text-sm text-stone-700">{FLEET_HINT}</p>
        )}
        {loads.length === 0 && task.kind !== 'done' && (
          <p className="font-semibold text-stone-900">{taskNote(task)}</p>
        )}
      </div>
      {task.kind === 'meeting' && (
        <SellerButton
          seller={{ portId: MEETING_PORT, isCheap: false }}
          game={game}
          onSailTo={onSailTo}
          onEnterPort={onEnterPort}
        />
      )}
      {loads.map((load) => (
        <LoadRow
          key={load.goodId}
          load={load}
          game={game}
          onSailTo={onSailTo}
          onEnterPort={onEnterPort}
        />
      ))}
    </section>
  )
}

type LoadRowProps = {
  load: Load
  game: GameState
  onSailTo: (place: Location) => void
  onEnterPort: () => void
}

/** A good to bring: how much is in the hold, and the ports to buy the rest in. */
const LoadRow = ({ load, game, onSailTo, onEnterPort }: LoadRowProps) => {
  const { goodId, units, aboard, coming = 0 } = load
  const isLacking = aboard + coming < units
  const sellers = useMemo(
    () => (isLacking ? sellersOf(game, goodId) : []),
    [game, goodId, isLacking],
  )
  return (
    <div className="flex flex-col gap-2">
      <SupplyBar goodId={goodId} note="у трюмі" have={aboard} total={units} aboard={0} />
      {coming > 0 && (
        <p className="text-sm text-stone-700">Ще {goodAmount(goodId, coming)} везе твій флот.</p>
      )}
      {sellers.length > 0 && (
        <ul aria-label="Де купити" className="flex flex-wrap gap-2">
          {sellers.map((seller) => (
            <li key={seller.portId}>
              <SellerButton
                seller={seller}
                game={game}
                onSailTo={onSailTo}
                onEnterPort={onEnterPort}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type SellerButtonProps = {
  seller: Seller
  game: GameState
  onSailTo: (place: Location) => void
  onEnterPort: () => void
}

const SellerButton = ({
  seller: { portId, isCheap },
  game,
  onSailTo,
  onEnterPort,
}: SellerButtonProps) => {
  const place: Location = { kind: 'port', portId }
  const isHere = dockedPort(game) === portId
  const plan = isHere ? undefined : planVoyage(game, place)
  const note = isHere ? 'ти тут' : plan ? formatDays(plan.days) : undefined
  return (
    <button
      type="button"
      onClick={() => (isHere ? onEnterPort() : onSailTo(place))}
      className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
    >
      {PORTS[portId].name}
      <span className="font-normal text-stone-600">
        {note && `, ${note}`}
        {isCheap && ', дешево'}
      </span>
    </button>
  )
}
