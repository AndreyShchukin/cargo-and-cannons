import { MAX_ERRANDS } from '../../engine/errands.ts'
import { openTips, openWager } from '../../state/bar.ts'
import type { GameState } from '../../state/game.ts'
import { ErrandRow, PassageRow } from '../ContractRows.tsx'
import { GOODS } from '../../data/goods.ts'
import { PORTS } from '../../data/ports.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { PARCHMENT_CARD } from '../theme.ts'

type ErrandsCardProps = { game: GameState; onClose: () => void }

/** Everything the player has promised: the magistrates' errands and the passengers aboard. */
export const ErrandsCard = ({ game, onClose }: ErrandsCardProps) => {
  const errands = game.player.errands ?? []
  const passengers = game.player.passengers ?? []
  const people = passengers.reduce((sum, { count }) => sum + count, 0)
  return (
    <div
      className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-7rem)] flex-col gap-3 overflow-y-auto px-4 py-3 font-serif`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-stone-900">
          Доручення{' '}
          <span className="font-sans text-sm font-normal text-stone-500 tabular-nums">
            {errands.length}/{MAX_ERRANDS}
          </span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xl leading-none text-stone-500 hover:text-stone-900"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>
      {errands.length === 0 ? (
        <p className="font-sans text-sm text-stone-500">
          Доручень немає. Їх дає посланець магістрату в таверні будь-якого порту.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {errands.map((errand) => (
            <ErrandRow key={errand.id} errand={errand} day={game.day} />
          ))}
        </ul>
      )}
      <h3 className="font-semibold text-stone-900">
        Пасажири{' '}
        {people > 0 && (
          <span className="font-sans text-sm font-normal text-stone-500 tabular-nums">
            {formatAmount(people)}
          </span>
        )}
      </h3>
      {passengers.length === 0 ? (
        <p className="font-sans text-sm text-stone-500">
          На борту нікого. Пасажирів беруть у таверні.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {passengers.map((passage) => (
            <PassageRow key={passage.id} passage={passage} day={game.day} isAboard />
          ))}
        </ul>
      )}
      <FromTheBar game={game} />
      <p className="font-sans text-xs text-stone-500">
        Не встигнеш з дорученням, і репутація впаде на 10, а за недовезений казенний вантаж стягнуть
        його вартість. Пасажири за кожен день запізнення платять на десяту частину менше.
      </p>
    </div>
  )
}

/** What was agreed at taverns' bars: the running bet and the words paid for. */
const FromTheBar = ({ game }: { game: GameState }) => {
  const wager = openWager(game)
  const tips = openTips(game)
  if (!wager && tips.length === 0) return null
  return (
    <>
      <h3 className="font-semibold text-stone-900">Із шинквасу</h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 font-sans text-sm text-stone-700">
        {wager && (
          <li>
            Заклад: {PORTS[wager.portId].name} до дня {wager.by}. Виграш{' '}
            {formatDucats(wager.win)} віддасть тамтешній господар таверни.
          </li>
        )}
        {tips.map(({ portId, goodId, from, until }) => (
          <li key={`${portId}:${from}`}>
            {PORTS[portId].name}: {game.day < from ? `з дня ${from} ` : ''}до дня {until} дорого
            купують {GOODS[goodId].name.toLowerCase()}
          </li>
        ))}
      </ul>
    </>
  )
}
