import { useState } from 'react'
import { raceDaysLeft, wealthOf, type Race } from '../../state/regatta.ts'
import type { Attempt } from '../../state/regattaBook.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDays, formatDucats } from '../format.ts'
import { INK_BUTTON, LOSS_TEXT, PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { CloseButton, Overlay } from '../treasure/Overlay.tsx'
import { BestVoyage } from './RegattaHarbour.tsx'
import type { Leader } from './leader.ts'
import { WealthChart } from './RegattaParts.tsx'
import { dealText } from './regattaText.ts'

/** What the map needs to show of a race besides the race itself. */
export type RaceView = {
  /** The captain's best finished race this week, to measure against. */
  best: Attempt | undefined
  /** The first of the shared table, if there is one and it is somebody else. */
  leader?: Leader | undefined
  /** Back to the harbour of the week; the race waits. */
  onLeave: () => void
  /** Ends the race now, with what the captain has. */
  onFinish: () => void
}

type RacePlaqueProps = { game: GameState; race: Race; view: RaceView; onOpen: () => void }

/** On the map: the days left, the captain's wealth, and what the best race had by this day. */
export const RacePlaque = ({ game, race, view, onOpen }: RacePlaqueProps) => {
  const rival = (view.leader ?? view.best)?.wealth[game.day - race.startDay]
  const wealth = wealthOf(game)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className={`island-task ${PARCHMENT_CARD} pointer-events-auto`}
    >
      <Pennant className="h-9 w-9 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-xs leading-tight text-amber-900">
          Регата · ще {formatDays(raceDaysLeft(race, game.day))}
        </span>
        <strong className="block truncate">Статки {formatAmount(wealth)}</strong>
        {rival !== undefined && (
          <small className={`block truncate ${rival > wealth ? LOSS_TEXT : 'text-stone-700'}`}>
            {view.leader ? 'Лідер цього дня мав' : 'Найкраща цього дня:'} {formatAmount(rival)}
          </small>
        )}
      </span>
      <span aria-hidden="true" className="shrink-0 text-xl leading-none text-amber-900">
        ›
      </span>
    </button>
  )
}

const Pennant = ({ className }: { className: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true" stroke="#4a2c14">
    <path d="M10 38V3" strokeWidth="3" strokeLinecap="round" />
    <path d="M11 4 L36 11 L11 20Z" fill="#d9a441" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

type RaceDialogProps = { game: GameState; race: Race; view: RaceView; onClose: () => void }

/** The race so far, and the two ways out of it: to come back later, or to end it here. */
export const RaceDialog = ({ game, race, view, onClose }: RaceDialogProps) => {
  const [isAsking, setAsking] = useState(false)
  const { best, leader } = view
  const other = leader
    ? { wealth: leader.wealth, label: 'лідер' }
    : best && { wealth: best.wealth, label: 'найкраща' }
  return (
    <Overlay titleId="race-title" onClose={onClose} className="max-w-lg gap-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id="race-title" className="text-2xl leading-tight font-bold text-stone-900">
            Регата, спроба {race.attempt}
          </h2>
          <p className="font-sans text-sm text-stone-700">
            Лишилося {formatDays(raceDaysLeft(race, game.day))}, статки{' '}
            {formatDucats(wealthOf(game))}
          </p>
        </div>
        <CloseButton onClose={onClose} />
      </header>
      {(race.wealth.length > 1 || other) && (
        <WealthChart
          wealth={race.wealth}
          label="ця"
          other={other}
        />
      )}
      {race.best && <BestVoyage>{dealText(race.best)}</BestVoyage>}
      <p className="font-sans text-sm text-stone-700">
        Статки: гроші й товар у трюмі за ціною купівлі. Після останнього дня заїзд закінчиться сам, де б
        не був корабель.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onClose} className={`${SEAL_BUTTON} min-h-11 flex-1 whitespace-nowrap max-sm:basis-full`}>
          Плисти далі
        </button>
        <button type="button" onClick={view.onLeave} className={`${INK_BUTTON} min-h-11 max-sm:flex-1 whitespace-nowrap`}>
          Вийти в гавань
        </button>
        <button
          type="button"
          onClick={() => (isAsking ? view.onFinish() : setAsking(true))}
          onBlur={() => setAsking(false)}
          className={`${INK_BUTTON} min-h-11 whitespace-nowrap max-sm:flex-1`}
        >
          {isAsking ? 'Точно закінчити?' : 'Закінчити зараз'}
        </button>
      </div>
    </Overlay>
  )
}
