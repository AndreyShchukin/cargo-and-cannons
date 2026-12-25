import type { RelicId } from '../../data/relics.ts'
import { relicPrice } from '../../engine/relics.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { bestPortLine } from './relicText.ts'

type RelicSaleProps = { game: GameState; id: RelicId; onSell: () => void }

/** A spare relic: what it fetches here, and where the captain has seen it fetch more. */
export const RelicSale = ({ game, id, onSell }: RelicSaleProps) => {
  const count = (game.spareRelics ?? []).filter((each) => each === id).length
  if (count === 0) return null
  const here = dockedPort(game)
  const price = here && relicPrice(id, here)
  return (
    <div className="flex flex-col items-start gap-2 rounded border border-amber-900/30 bg-[#fbf5e4] p-3 font-sans text-sm text-stone-700">
      <p>
        Зайвих: <strong className="text-stone-900">{count}</strong>.{' '}
        {!price && 'Продати можна антиквару в будь-якому порту. '}
        {bestPortLine(game, id)}
      </p>
      {price && (
        <button
          type="button"
          onClick={onSell}
          className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
        >
          Продати за {formatDucats(price)}
        </button>
      )}
    </div>
  )
}
