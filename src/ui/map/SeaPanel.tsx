import { daysToGo, type GameState } from '../../state/game.ts'
import { formatDays } from '../format.ts'
import { placeName, SAIL_SPEEDS, type Notice, type useGame } from '../useGame.ts'

type SeaPanelProps = {
  game: GameState
  sea: ReturnType<typeof useGame>['sea']
  notice: Notice | undefined
  onAnchor: () => void
}

const BUTTON =
  'rounded px-3 py-1 text-sm font-medium disabled:opacity-40 bg-slate-700 text-slate-100 hover:bg-slate-600'
const ACTIVE = 'rounded px-3 py-1 text-sm font-medium bg-amber-500 text-slate-900'

/** At sea: where the ship is heading, and the controls of time and course. */
export const SeaPanel = ({ game, sea, notice, onAnchor }: SeaPanelProps) => {
  const { voyage } = game
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold text-amber-100">У відкритому морі</h2>
      {voyage ? (
        <p className="text-slate-300">
          Курс на{' '}
          <span className="font-semibold text-amber-100">{placeName(voyage.destination)}</span>, ще{' '}
          {formatDays(daysToGo(game))}.
        </p>
      ) : (
        <p className="text-slate-300">Корабель стоїть на якорі.</p>
      )}
      {voyage && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={sea.togglePause} className={BUTTON}>
            {sea.isPaused ? '▶ Далі' : '❚❚ Пауза'}
          </button>
          {SAIL_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => sea.setSpeed(speed)}
              aria-pressed={sea.speed === speed}
              className={sea.speed === speed ? ACTIVE : BUTTON}
            >
              ×{speed}
            </button>
          ))}
        </div>
      )}
      {voyage && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onAnchor} className={BUTTON}>
            Кинути якір
          </button>
          <button type="button" onClick={sea.skip} className={BUTTON}>
            Пропустити дорогу
          </button>
        </div>
      )}
      <p className="text-sm text-slate-400">
        Клікни на будь-яке місце в морі або на порт, щоб {voyage ? 'змінити курс' : 'плисти далі'}.
      </p>
      {notice && <p className="text-sm text-sky-200">{notice.text}</p>}
    </div>
  )
}
