import { NPCS } from '../../data/fleet.ts'
import { huntersOf } from '../../engine/battle.ts'
import { portTo } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { daysToGo, isWanted, type GameState } from '../../state/game.ts'
import { formatDays } from '../format.ts'
import { INK_BUTTON, LOSS_TEXT } from '../theme.ts'
import { placeName, type Notice, type useGame } from '../useGame.ts'

type SeaPanelProps = {
  game: GameState
  sea: ReturnType<typeof useGame>['sea']
  notice: Notice | undefined
  onAnchor: () => void
}

/** At sea: where the ship is heading, and the controls of time and course. */
export const SeaPanel = ({ game, sea, notice, onAnchor }: SeaPanelProps) => {
  const { voyage } = game
  const hunter = huntersOf(game.fleet)[0]
  const quarry = game.chase?.target
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-serif text-xl font-bold text-stone-900">У відкритому морі</h2>
      {voyage?.drifting ? (
        <p className={LOSS_TEXT}>
          Дрейф: бракує матросів, на борту {game.crew.sailors} з потрібних{' '}
          {SHIP_TYPES[game.ship.type].crew.min}. Течія несе{' '}
          <span className="font-semibold">
            {voyage.destination.kind === 'port'
              ? portTo(voyage.destination.portId)
              : 'у відкрите море'}
          </span>
          , ще {formatDays(daysToGo(game))}.
        </p>
      ) : quarry ? (
        <p className="text-stone-700">
          Женемося за: <span className="font-semibold text-stone-900">{NPCS[quarry].name}</span>.
        </p>
      ) : voyage ? (
        <p className="text-stone-700">
          Курс на{' '}
          <span className="font-semibold text-stone-900">{placeName(voyage.destination)}</span>, ще{' '}
          {formatDays(daysToGo(game))}.
        </p>
      ) : (
        <p className="text-stone-700">Корабель стоїть на якорі.</p>
      )}
      {isWanted(game) && (
        <p className={`text-sm ${LOSS_TEXT}`}>
          Тебе розшукують військові ще {formatDays(game.wantedUntil - game.day)}.
        </p>
      )}
      {hunter && (
        <p role="status" className={`font-semibold ${LOSS_TEXT}`}>
          {game.fleet.find(({ id }) => id === hunter)?.chase?.arrest
            ? `За нами женеться ескадра: ${NPCS[hunter].name} з ескортом. Хочуть нас затримати! Тікай у порт або тримай повний хід.`
            : `За нами женеться ${NPCS[hunter].name}! Тікай у порт або тримай повний хід.`}
        </p>
      )}
      {voyage && (
        <div className="flex flex-wrap gap-2">
          {!voyage.drifting && (
            <button type="button" onClick={onAnchor} className={INK_BUTTON}>
              Кинути якір
            </button>
          )}
          {!quarry && (
            <button type="button" onClick={sea.skip} className={INK_BUTTON}>
              Пропустити дорогу
            </button>
          )}
        </div>
      )}
      {!voyage?.drifting && (
        <p className="text-sm text-stone-500">
          Клікни на будь-яке місце в морі або на порт, щоб {voyage ? 'змінити курс' : 'плисти далі'}
          .
        </p>
      )}
      {notice && <p className="text-sm text-stone-700 italic">{notice.text}</p>}
    </div>
  )
}
