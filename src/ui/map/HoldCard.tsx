import { GOOD_IDS, GOODS } from '../../data/goods.ts'
import { cargoLoad, type Player } from '../../engine/trade.ts'
import { formatAmount, formatDucats } from '../format.ts'

type HoldCardProps = { player: Player; onClose: () => void }

/** What the ship carries, opened by clicking the ship on the map. */
export const HoldCard = ({ player, onClose }: HoldCardProps) => {
  const lots = GOOD_IDS.filter((id) => player.cargo[id].quantity > 0)
  return (
    <div className="flex flex-col gap-2 rounded border border-amber-800/50 bg-slate-800 px-4 py-3">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold text-amber-100">Трюм</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-200"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>
      <p className="text-sm text-slate-400 tabular-nums">
        {formatAmount(cargoLoad(player))} / {formatAmount(player.holdCapacity)} місць ·{' '}
        {formatDucats(player.gold)}
      </p>
      {lots.length === 0 ? (
        <p className="text-sm text-slate-400">Порожньо.</p>
      ) : (
        <ul className="text-sm">
          {lots.map((id) => (
            <li key={id} className="flex justify-between tabular-nums">
              <span className="text-amber-100">{GOODS[id].name}</span>
              <span>{formatAmount(player.cargo[id].quantity)} од.</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
