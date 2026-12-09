import { daysToGo, type GameState } from '../../state/game.ts'
import { formatDays } from '../format.ts'
import { INK_BUTTON, INK_BUTTON_ACTIVE } from '../theme.ts'
import { placeName, SAIL_SPEEDS, type Notice, type useGame } from '../useGame.ts'

type SeaPanelProps = {
  game: GameState
  sea: ReturnType<typeof useGame>['sea']
  notice: Notice | undefined
  onAnchor: () => void
}

/** At sea: where the ship is heading, and the controls of time and course. */
export const SeaPanel = ({ game, sea, notice, onAnchor }: SeaPanelProps) => {
  const { voyage } = game
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-serif text-xl font-bold text-stone-900">У відкритому морі</h2>
      {voyage ? (
        <p className="text-stone-700">
          Курс на{' '}
          <span className="font-semibold text-stone-900">{placeName(voyage.destination)}</span>, ще{' '}
          {formatDays(daysToGo(game))}.
        </p>
      ) : (
        <p className="text-stone-700">Корабель стоїть на якорі.</p>
      )}
      {voyage && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={sea.togglePause} className={INK_BUTTON}>
            {sea.isPaused ? '▶ Далі' : '❚❚ Пауза'}
          </button>
          {SAIL_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => sea.setSpeed(speed)}
              aria-pressed={sea.speed === speed}
              className={sea.speed === speed ? INK_BUTTON_ACTIVE : INK_BUTTON}
            >
              ×{speed}
            </button>
          ))}
        </div>
      )}
      {voyage && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onAnchor} className={INK_BUTTON}>
            Кинути якір
          </button>
          <button type="button" onClick={sea.skip} className={INK_BUTTON}>
            Пропустити дорогу
          </button>
        </div>
      )}
      <p className="text-sm text-stone-500">
        Клікни на будь-яке місце в морі або на порт, щоб {voyage ? 'змінити курс' : 'плисти далі'}.
      </p>
      {notice && <p className="text-sm text-stone-700 italic">{notice.text}</p>}
    </div>
  )
}
