import { diverHere } from '../../state/galleon.ts'
import type { GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'
import { SEAL_BUTTON } from '../theme.ts'

/** The old diver at the bar, who knows where a galleon of the silver fleet went down. */
export const DiverCard = ({ game, onPay }: { game: GameState; onPay: () => void }) => {
  const price = diverHere(game)
  if (price === undefined) return null
  const canPay = game.player.gold >= price
  return (
    <article className="flex flex-col gap-2 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <h3 className="font-serif text-lg font-semibold text-stone-900">Старий нирець</h3>
      <p className="font-serif text-stone-700 italic">
        «Корабель срібного флоту, на мілині, цілісінький. Я торкався його щогли. Місце покажу, а
        дзвін мій лежить у сараї, забирай і його.»
      </p>
      <button
        type="button"
        onClick={onPay}
        disabled={!canPay}
        className={`${SEAL_BUTTON} min-h-11 self-start whitespace-nowrap`}
      >
        Купити місце: {formatDucats(price)}
      </button>
      {!canPay && <p className="text-xs text-stone-500">Бракує дукатів.</p>}
    </article>
  )
}
