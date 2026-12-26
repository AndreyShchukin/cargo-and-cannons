import { useState } from 'react'
import { PORTS, portTo, type PortId } from '../../data/ports.ts'
import { MAX_ERRANDS, type Errand } from '../../engine/errands.ts'
import { settlerCount } from '../../engine/settlers.ts'
import { freeHoldSpace } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { daysLeftText, URGENT_DAYS } from '../errandReport.ts'
import { formatAmount, formatDays, formatPeople } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { HireStage, TableTop } from '../hiring/HireStage.tsx'
import { quoted } from '../hiring/talkText.ts'
import { Person } from '../people/Person.tsx'
import { boardAt, canHandIn, type BoardSpot } from './boardSpots.ts'
import { gistOf, headingOf, messengerLines, partyKind, settlersName } from './boardText.ts'
import { NoticeArt } from './NoticeArt.tsx'
import { PartyFigures } from './PartyFigures.tsx'
import './board.css'

type BoardHallProps = {
  game: GameState
  portId: PortId
  onSpot: (spot: BoardSpot) => void
}

/** The wall with the notice board, the bench of travellers, and what the player already carries. */
export const BoardHall = ({ game, portId, onSpot }: BoardHallProps) => {
  const view = boardAt(game, portId)
  const [told, setTold] = useState(0)
  const lines = messengerLines(game, view, portId)
  const space = freeHoldSpace(game.player)
  const settlersAboard = settlerCount(game.player.settlers)
  const parties = view.waiting.length + (view.settlers ? 1 : 0)
  return (
    <div className="boardhall">
      <section aria-label="Дошка оголошень">
        <HireStage portId={portId} backdrop="shelves" className="board-stage">
          <div className="noticeboard">
            {view.pinned.map((errand) => (
              <PinnedPaper
                key={errand.id}
                errand={errand}
                day={game.day}
                onRead={() => onSpot({ kind: 'notice', id: errand.id })}
              />
            ))}
            {view.pinned.length === 0 && (
              <p className="noticeboard-bare">
                {view.isDistrusted ? 'Папери перевернуто лицем до дошки' : 'Лишилися самі цвяхи'}
              </p>
            )}
          </div>
          <button
            type="button"
            className="messenger"
            onClick={() => setTold((count) => count + 1)}
            aria-label="Посланець магістрату: розпитати"
          >
            <Person post="steward" name="Посланець магістрату" portId={portId} className="messenger-figure" />
            <span className="hire-plate">
              <b>Посланець</b>
            </span>
          </button>
        </HireStage>
        <p className="hire-speech board-speech" aria-live="polite">
          {quoted(lines[told % lines.length] ?? lines[0])}
        </p>
        <div className="satchel" role="group" aria-label={`У сумці ${view.carried.length} з ${MAX_ERRANDS}`}>
          <h3>Твоя сумка</h3>
          {Array.from({ length: Math.max(MAX_ERRANDS, view.carried.length) }, (_, slot) => {
            const errand = view.carried[slot]
            return errand ? (
              <CarriedPaper
                key={errand.id}
                errand={errand}
                day={game.day}
                isReady={canHandIn(game, errand, portId)}
                onRead={() => onSpot({ kind: 'notice', id: errand.id })}
              />
            ) : (
              <span key={slot} className="satchel-empty">
                місце для доручення
              </span>
            )
          })}
        </div>
      </section>
      <section aria-label="Пасажири">
        <HireStage portId={portId} backdrop="tables" className="board-stage">
          <TableTop isBare />
          {parties === 0 && (
            <p className="absolute inset-x-4 top-1/3 text-center font-serif text-lg text-amber-100 italic">
              Сьогодні ніхто більше не шукає корабель. Завтра прийдуть інші.
            </p>
          )}
          <ul className={`hire-guests hire-guests-${parties}`}>
            {view.settlers && (
              <PartyOnBench
                portId={portId}
                id={view.settlers.id}
                count={view.settlers.count}
                title={settlersName(view.settlers)}
                note={`${view.settlers.count} ос.`}
                onTalk={() => view.settlers && onSpot({ kind: 'settlers', id: view.settlers.id })}
              />
            )}
            {view.waiting.map((passage) => (
              <PartyOnBench
                key={passage.id}
                portId={portId}
                id={passage.id}
                count={passage.count}
                title={PORTS[passage.to].name}
                note={`${passage.count} ос.`}
                fare={passage.fare}
                onTalk={() => onSpot({ kind: 'party', id: passage.id })}
              />
            ))}
          </ul>
        </HireStage>
        <p className="board-room">
          Кожен займе одне місце в трюмі. Вільно: <b>{formatAmount(space)}</b>
        </p>
        {(view.aboard.length > 0 || settlersAboard > 0) && (
          <div className="gangway" role="group" aria-label="Уже на борту">
            <h3>На борту</h3>
            {view.aboard.map((passage) => {
              const left = passage.dueDay - game.day
              return (
                <button
                  key={passage.id}
                  type="button"
                  onClick={() => onSpot({ kind: 'party', id: passage.id })}
                  aria-label={`${partyKind(passage).name} ${portTo(passage.to)}, ${formatPeople(passage.count)}`}
                >
                  <span className="gangway-face">
                    <PartyFigures portId={portId} party={passage.id} count={1} isSmall />
                  </span>
                  <span>
                    <b>{PORTS[passage.to].name}</b>
                    <small className={left < 0 ? 'is-late' : ''}>
                      {left < 0 ? `спізнення ${formatDays(-left)}` : formatDays(left)}
                    </small>
                  </span>
                </button>
              )
            })}
            {settlersAboard > 0 && (
              <p>
                <b>На острів</b>
                <small>{formatPeople(settlersAboard)}</small>
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

type PaperProps = { errand: Errand; day: number; onRead: () => void }

const PinnedPaper = ({ errand, day, onRead }: PaperProps) => (
  <button type="button" className={`notice is-${errand.kind}`} onClick={onRead}>
    <NoticeArt errand={errand} />
    <b>{headingOf(errand)}</b>
    <span className="notice-gist">{gistOf(errand)}</span>
    <span className="notice-pay">
      <Coin className="h-4 w-4" /> {formatAmount(errand.reward)}
    </span>
    <span className="sr-only">, {daysLeftText(errand.dueDay - day)}, прочитати</span>
  </button>
)

const CarriedPaper = ({ errand, day, isReady, onRead }: PaperProps & { isReady: boolean }) => {
  const left = errand.dueDay - day
  return (
    <button type="button" className={`satchel-paper ${isReady ? 'is-ready' : ''}`} onClick={onRead}>
      <NoticeArt errand={errand} />
      <span>
        <b>{gistOf(errand)}</b>
        <small className={left <= URGENT_DAYS && !isReady ? 'is-late' : ''}>
          {isReady ? 'можна здати' : daysLeftText(left)}
        </small>
      </span>
    </button>
  )
}

type PartyOnBenchProps = {
  portId: PortId
  id: string
  count: number
  title: string
  note: string
  fare?: number
  onTalk: () => void
}

const PartyOnBench = ({ portId, id, count, title, note, fare, onTalk }: PartyOnBenchProps) => (
  <li className="relative min-w-0 flex-1">
    <button type="button" onClick={onTalk} className="hire-guest">
      <PartyFigures portId={portId} party={id} count={count} />
      <span className="hire-plate">
        <b>{title}</b>
        <small>
          <span className="whitespace-nowrap">{note}</span>
          {fare !== undefined && (
            <>
              {' '}
              <span className="whitespace-nowrap">
                <Coin className="inline h-3.5 w-3.5 align-[-2px]" /> {formatAmount(fare)}
              </span>
            </>
          )}
        </small>
      </span>
    </button>
  </li>
)
