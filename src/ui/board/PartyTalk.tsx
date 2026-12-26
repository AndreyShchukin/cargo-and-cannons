import { useMemo, useState, type ReactNode } from 'react'
import { PORT_POSITIONS } from '../../data/map.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { standingFor } from '../../engine/passengers.ts'
import { freeHoldSpace } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDays, formatPeople } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import type { Question } from '../hiring/guests.ts'
import { HireStage, TableTop } from '../hiring/HireStage.tsx'
import { TalkQuestions } from '../hiring/TalkQuestions.tsx'
import { quoted } from '../hiring/talkText.ts'
import { SeaChart } from '../SeaChart.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import type { BoardFind } from './boardSpots.ts'
import {
  partyAbout,
  partyGreeting,
  partyKind,
  partyQuestions,
  roomObstacle,
  settlerQuestions,
  settlersName,
} from './boardText.ts'
import { PartyFigures } from './PartyFigures.tsx'

type PartyTalkProps = {
  game: GameState
  portId: PortId
  find: Exclude<BoardFind, { kind: 'notice' }>
  onCall: () => void
  onLeave: () => void
}

type Talk = {
  id: string
  count: number
  name: string
  about: string
  greeting: string
  questions: readonly Question[]
  isAboard: boolean
}

const talkOf = (game: GameState, find: PartyTalkProps['find']): Talk => {
  if (find.kind === 'settlers')
    return {
      id: find.group.id,
      count: find.group.count,
      name: settlersName(find.group),
      about: `${formatPeople(find.group.count)}, шукають новий дім`,
      greeting: 'Нам нікуди вертатися, капітане. Кажуть, на твоєму острові є місце.',
      questions: settlerQuestions(game.island?.village?.name ?? 'острів'),
      isAboard: false,
    }
  const { passage, isAboard } = find
  return {
    id: passage.id,
    count: passage.count,
    name: partyKind(passage).name,
    about: partyAbout(passage),
    greeting: partyGreeting(passage, isAboard, game.day),
    questions: partyQuestions(passage),
    isAboard,
  }
}

/** A talk with people who want a passage: where to, for how much, and whether there is room. */
export const PartyTalk = ({ game, portId, find, onCall, onLeave }: PartyTalkProps) => {
  const [asked, setAsked] = useState<string | undefined>(undefined)
  const talk = talkOf(game, find)
  const answer = talk.questions.find(({ ask }) => ask === asked)?.answer
  const obstacle = talk.isAboard ? undefined : roomObstacle(game, talk.count)
  const passage = find.kind === 'party' ? find.passage : undefined
  const to = passage?.to
  const course = useMemo(
    () => to && [portId, to].map((port) => ({ name: PORTS[port].name, at: PORT_POSITIONS[port] })),
    [portId, to],
  )
  const daysLeft = passage && passage.dueDay - game.day
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-6 short:flex-row! short:gap-4">
      <HireStage portId={portId} backdrop="tables" className="sheet-stage party-portrait">
        <PartyFigures portId={portId} party={talk.id} count={talk.count} />
        <TableTop isBare />
      </HireStage>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3 short:gap-2!">
        <header className="short:flex short:items-baseline short:gap-3">
          <h3 className="font-serif text-[22px] leading-tight font-bold text-stone-900 sm:text-[27px] short:text-xl!">
            {talk.name}
          </h3>
          <p className="text-sm text-stone-600">{talk.about}</p>
        </header>
        <p aria-live="polite" className="hire-speech">
          {quoted(answer ?? talk.greeting)}
        </p>
        <TalkQuestions questions={talk.questions} asked={asked} onAsk={setAsked} />
        <div className="party-terms">
          {course && (
            <div className="party-chart">
              <SeaChart stops={course} isSmall />
            </div>
          )}
          <dl>
            {passage && daysLeft !== undefined && (
              <>
                <Term label="Плата">
                  <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(passage.fare)}
                </Term>
                <Term label="Строк">
                  <span className={daysLeft < 0 ? LOSS_TEXT : ''}>
                    {daysLeft < 0 ? `спізнення ${formatDays(-daysLeft)}` : formatDays(daysLeft)}
                  </span>
                </Term>
                <Term label="Репутація">+{standingFor(passage)}</Term>
              </>
            )}
            {!talk.isAboard && <Berths game={game} count={talk.count} />}
          </dl>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onLeave}
            className={`min-h-12 whitespace-nowrap short:min-h-11 ${INK_BUTTON} text-base! ${talk.isAboard ? 'flex-1' : ''}`}
          >
            {talk.isAboard ? 'Дякую за розмову' : 'Іншим разом'}
          </button>
          {!talk.isAboard && (
            <button
              type="button"
              onClick={onCall}
              disabled={obstacle !== undefined}
              className={`min-h-12 flex-1 whitespace-nowrap short:min-h-11 ${SEAL_BUTTON}`}
            >
              Кличу на борт
            </button>
          )}
        </div>
        {obstacle && <p className={`text-sm ${LOSS_TEXT}`}>{obstacle}</p>}
      </div>
    </div>
  )
}

const Term = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
)

/** The hold as it is, and the part these people would fill. */
const Berths = ({ game, count }: { game: GameState; count: number }) => {
  const hold = game.player.holdCapacity
  const free = freeHoldSpace(game.player)
  const width = (units: number) => `${(100 * Math.max(0, units)) / hold}%`
  return (
    <div className="party-berths">
      <dt>
        Трюм: займуть {count}, вільно {formatAmount(free)}
      </dt>
      <dd className="hire-berth-bar" aria-hidden="true">
        <span className="is-kept" style={{ width: width(hold - free) }} />
        <span className="is-new" style={{ width: width(Math.min(count, free)) }} />
      </dd>
    </div>
  )
}
