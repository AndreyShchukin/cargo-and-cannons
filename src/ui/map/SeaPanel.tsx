import { chartArt } from './chartArt.ts'
import { NPCS } from '../../data/fleet.ts'
import { huntersOf } from '../../engine/battle.ts'
import { portTo } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { useState } from 'react'
import { mastFactor } from '../../engine/krakenMeeting.ts'
import { prizeValue, towFactor } from '../../engine/prizes.ts'
import { daysToGo, isWanted, type GameState } from '../../state/game.ts'
import { formatDays, formatDucats } from '../format.ts'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import type { Notice, useGame } from '../useGame.ts'
import { destinationText } from './hudModel.ts'

type SeaPanelProps = {
  game: GameState
  sea: ReturnType<typeof useGame>['sea']
  notice: Notice | undefined
  onAnchor: () => void
  /** Off the shore on the treasure map: opens the landing again. */
  onLand: (() => void) | undefined
  /** Over the sunken galleon: opens the offer of the bell again. */
  onDive: (() => void) | undefined
  /** Off the island's beach: takes the captain ashore. */
  onGoAshore: (() => void) | undefined
}

/** At sea: where the ship is heading, and the controls of time and course. */
export const SeaPanel = ({ game, sea, notice, onAnchor, onLand, onDive, onGoAshore }: SeaPanelProps) => {
  const { voyage } = game
  const hunter = huntersOf(game.fleet)[0]
  const quarry = game.chase?.target
  return (
    <div className="flex flex-col gap-3">
      <h2 className="chart-offshore">
        <img src={chartArt.compass} alt="" />
        У відкритому морі
      </h2>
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
          Прямуємо{' '}
          <span className="font-semibold text-stone-900">{destinationText(voyage.destination)}</span>,
          ще{' '}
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
      {game.ship.brokenMast && (
        <p className={`text-sm ${LOSS_TEXT}`}>
          Щоглу зламано, хід {Math.round(mastFactor(game.ship) * 100)}% від звичайного. У порту
          поставлять нову.
        </p>
      )}
      {game.prizes && game.prizes.length > 0 && <TowNote game={game} onCast={sea.cutTow} />}
      {onLand && (
        <button type="button" onClick={onLand} className={`${SEAL_BUTTON} min-h-11 self-start`}>
          Висадитись по скарб
        </button>
      )}
      {onDive && (
        <button type="button" onClick={onDive} className={`${SEAL_BUTTON} min-h-11 self-start`}>
          Пірнати до галеона
        </button>
      )}
      {onGoAshore && (
        <button type="button" onClick={onGoAshore} className={`${SEAL_BUTTON} min-h-11 self-start`}>
          Зійти на острів
        </button>
      )}
      {voyage && (
        <div className="flex flex-wrap gap-2">
          {!voyage.drifting && (
            <button type="button" onClick={onAnchor} className={INK_BUTTON}>
              Кинути якір
            </button>
          )}
          {/* A race counts its days: they are sailed one by one. */}
          {!quarry && !game.regatta && (
            <button type="button" onClick={sea.skip} className={INK_BUTTON}>
              Пропустити дорогу
            </button>
          )}
        </div>
      )}
      {!voyage?.drifting && (
        <p className="text-sm text-stone-500">
          Обери порт або точку в морі, щоб {voyage ? 'змінити курс' : 'плисти далі'}
          .
        </p>
      )}
      {notice && <p className="text-sm text-stone-700 italic">{notice.text}</p>}
    </div>
  )
}

type TowNoteProps = { game: GameState; onCast: () => void }

/** The prizes in tow: what they will fetch in port, how they slow her, and the line to cut. */
const TowNote = ({ game, onCast }: TowNoteProps) => {
  const [isAsking, setAsking] = useState(false)
  const prizes = game.prizes ?? []
  const worth = prizes.reduce((sum, prize) => sum + prizeValue(prize), 0)
  return (
    <div className="flex flex-col gap-2 rounded border border-amber-900/25 bg-amber-50/50 px-3 py-2 text-sm">
      <p className="text-stone-700">
        На буксирі: <span className="font-semibold text-stone-900">{prizes.map(({ name }) => name).join(', ')}</span>.
        Хід {Math.round(towFactor(prizes) * 100)}% від звичайного. У першому ж порту призовий суд
        дасть близько {formatDucats(worth)}.
      </p>
      <button
        type="button"
        onClick={() => (isAsking ? onCast() : setAsking(true))}
        onBlur={() => setAsking(false)}
        className={`${INK_BUTTON} self-start`}
      >
        {isAsking ? 'Точно кинути?' : 'Кинути буксир'}
      </button>
    </div>
  )
}
