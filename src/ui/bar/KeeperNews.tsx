import { GOODS } from '../../data/goods.ts'
import { PORTS } from '../../data/ports.ts'
import { RUMOUR_GAIN, RUMOUR_PRICE } from '../../data/secrecy.ts'
import { daysToRumour } from '../../engine/secrecy.ts'
import { SHORTAGE_NAMES, eventEffect, shortagesNow } from '../../engine/towns.ts'
import type { GameState } from '../../state/game.ts'
import { secrecyNow, taleBar } from '../../state/secrecy.ts'
import { formatDays } from '../format.ts'
import { TALES } from '../island/secrecyText.ts'
import { INK_BUTTON } from '../theme.ts'

/** Free talk at the bar: where a shortage or a glut is on, so a good fetches a high or low price there. */
export const TownGossip = ({ game }: { game: GameState }) => {
  const now = shortagesNow(game.towns, game.day)
  // With nothing to tell, the keeper's own words say so.
  if (now.length === 0) return null
  return (
    <div className="rounded border border-amber-900/30 bg-[#efe1bd]/60 px-3 py-2 text-sm text-stone-700">
      <p className="font-serif italic">У порту говорять:</p>
      <ul className="mt-0.5 list-disc pl-5">
        {now.map(({ portId, shortage }) => (
          <li key={portId}>
            {PORTS[portId].name}: {SHORTAGE_NAMES[shortage.cause]},{' '}
            {eventEffect(shortage, GOODS[shortage.good].name)} ще{' '}
            {formatDays(shortage.until - game.day)}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A false tale about the island: once the small town has a secret to keep. */
export const TaleCard = ({ game, onTell }: { game: GameState; onTell: () => void }) => {
  const secrecy = secrecyNow(game)
  if (!secrecy) return null
  const bar = taleBar(game)
  const { rumourOn } = secrecy
  const isJustTold = rumourOn === game.day
  return (
    <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <h3 className="font-serif text-lg font-semibold text-stone-900">Чутка про острів</h3>
      <p className="font-serif text-stone-700 italic">{TALES[game.day % TALES.length]}</p>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-stone-600">
          {isJustTold
            ? 'За столами вже сперечаються, де саме льоди. Тепер шукатимуть там.'
            : bar === 'legend'
              ? 'Про острів ніхто й не говорить. Нехай так і буде.'
              : bar === 'too-soon'
                ? `Попередню ще переказують. Нова піде за ${formatDays(daysToRumour(secrecy, game.day))}.`
                : `Пригости всіх і пошли цікавих не туди. Таємниця зросте на ${RUMOUR_GAIN}, зараз ${secrecy.level}.`}
        </p>
        {(bar === undefined || bar === 'no-gold') && (
          <button
            type="button"
            onClick={onTell}
            disabled={bar !== undefined}
            className={`min-h-11 shrink-0 whitespace-nowrap ${INK_BUTTON}`}
          >
            Пустити за {RUMOUR_PRICE}
          </button>
        )}
      </div>
    </article>
  )
}

