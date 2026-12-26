import { useMemo } from 'react'
import { NPCS } from '../../data/fleet.ts'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { PORT_STATE } from '../../data/states.ts'
import { ERRAND_CREDIT, ERRAND_FAILURE_PENALTY, type Errand } from '../../engine/errands.ts'
import type { GameState } from '../../state/game.ts'
import { daysLeftText, URGENT_DAYS } from '../errandReport.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { HireStage, TableTop } from '../hiring/HireStage.tsx'
import { HeapArt } from '../hold/Stack.tsx'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import { SeaChart, type Stop } from '../SeaChart.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { boardAt, isHandedInAt, type Notice } from './boardSpots.ts'
import { handInObstacle, headingOf, takeObstacle, wordingOf } from './boardText.ts'
import { NoticeArt } from './NoticeArt.tsx'

const stopAt = (port: PortId): Stop => ({ name: PORTS[port].name, at: PORT_POSITIONS[port] })

/** The course to draw: a letter's way, or the waters a pirate keeps to. */
const courseOf = (errand: Errand): readonly Stop[] | undefined => {
  switch (errand.kind) {
    case 'dispatch':
    case 'cargo':
      return [stopAt(errand.from), stopAt(errand.to)]
    case 'hunt': {
      const { name, station } = NPCS[errand.target]
      return [stopAt(errand.from), { name: name.replace(/^[^«]*/, ''), at: station.centre }]
    }
    default:
      return undefined
  }
}

type NoticeSheetProps = {
  game: GameState
  portId: PortId
  notice: Notice
  onTake: () => void
  onHandIn: () => void
  onLeave: () => void
}

/** One paper, taken down and read: what is asked, where, for how much. */
export const NoticeSheet = ({ game, portId, notice, onTake, onHandIn, onLeave }: NoticeSheetProps) => {
  const { errand, isTaken } = notice
  const course = useMemo(() => courseOf(errand), [errand])
  const daysLeft = errand.dueDay - game.day
  const isHere = isTaken && isHandedInAt(errand, portId)
  const obstacle = isTaken
    ? handInObstacle(game, errand, portId)
    : takeObstacle(game, boardAt(game, portId), errand)
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:gap-5 short:flex-row! short:gap-3">
      <HireStage portId={portId} backdrop="counter" className="sheet-stage">
        {course ? (
          <div className="sheet-chart">
            <SeaChart stops={course} />
          </div>
        ) : (
          'goodId' in errand && (
            <div className="sheet-heap">
              <HeapArt goodId={errand.goodId} quantity={errand.quantity} />
            </div>
          )
        )}
        {errand.kind === 'cargo' && (
          <div className="sheet-heap is-beside">
            <HeapArt goodId={errand.goodId} quantity={errand.quantity} />
          </div>
        )}
        {!course && <TableTop isBare />}
      </HireStage>
      <article className="sheet">
        <header>
          <svg viewBox="-14 -14 28 28" aria-hidden="true">
            <CoatOfArms stateId={PORT_STATE[errand.from]} x={0} y={0} size={25} />
          </svg>
          <div>
            <h3>{headingOf(errand)}</h3>
            <p>Магістрат, {PORTS[errand.from].name}</p>
          </div>
          <NoticeArt errand={errand} />
        </header>
        <p className="sheet-words">{wordingOf(errand)}</p>
        <dl>
          <div>
            <dt>Плата</dt>
            <dd>
              <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(errand.reward)}
            </dd>
          </div>
          <div>
            <dt>Строк</dt>
            <dd className={daysLeft <= URGENT_DAYS ? LOSS_TEXT : ''}>{daysLeftText(daysLeft)}</dd>
          </div>
          <div>
            <dt>Репутація</dt>
            <dd>
              +{ERRAND_CREDIT[errand.kind]} <small>або −{ERRAND_FAILURE_PENALTY}</small>
            </dd>
          </div>
        </dl>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className={`min-h-12 whitespace-nowrap short:min-h-11 ${INK_BUTTON} text-base! ${isTaken && !isHere ? 'flex-1' : ''}`}
          >
            {isTaken ? 'У сумку' : 'Повісити назад'}
          </button>
          {!isTaken && (
            <button
              type="button"
              onClick={onTake}
              disabled={obstacle !== undefined}
              className={`min-h-12 flex-1 whitespace-nowrap short:min-h-11 ${SEAL_BUTTON}`}
            >
              Беруся
            </button>
          )}
          {isHere && (
            <button
              type="button"
              onClick={onHandIn}
              disabled={obstacle !== undefined}
              className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap short:min-h-11 ${SEAL_BUTTON}`}
            >
              Здати <Coin className="h-5 w-5" /> {formatAmount(errand.reward)}
            </button>
          )}
        </div>
        {obstacle && <p className={`text-sm ${LOSS_TEXT}`}>{obstacle}</p>}
      </article>
    </div>
  )
}
