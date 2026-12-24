import { GOOD_IDS, GOODS } from '../../data/goods.ts'
import { portTo } from '../../data/ports.ts'
import { cargoLoad, type Player } from '../../engine/trade.ts'
import { settlerCount } from '../../engine/settlers.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { ContrabandMark } from '../Licence.tsx'
import { PARCHMENT_CARD } from '../theme.ts'

type HoldCardProps = { player: Player; onClose: () => void }

/** What the ship carries, opened by clicking the ship on the map. */
export const HoldCard = ({ player, onClose }: HoldCardProps) => {
  const lots = GOOD_IDS.filter((id) => player.cargo[id].quantity > 0)
  const passengers = player.passengers ?? []
  const settlers = settlerCount(player.settlers)
  return (
    <div className={`${PARCHMENT_CARD} flex max-h-[70dvh] flex-col gap-2 overflow-y-auto px-4 py-3 font-serif`}>
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold text-stone-900">Трюм</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-stone-500 hover:text-stone-900"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>
      <p className="text-sm text-stone-500 tabular-nums">
        {formatAmount(cargoLoad(player))} / {formatAmount(player.holdCapacity)} місць ·{' '}
        {formatDucats(player.gold)}
      </p>
      {passengers.length > 0 && (
        <ul className="text-sm">
          {passengers.map((passage) => (
            <li key={passage.id} className="flex justify-between gap-3 tabular-nums">
              <span className="text-stone-900">Пасажири {portTo(passage.to)}</span>
              <span>{passage.count} ос.</span>
            </li>
          ))}
        </ul>
      )}
      {settlers > 0 && (
        <p className="flex justify-between gap-3 text-sm tabular-nums">
          <span className="text-stone-900">Переселенці на острів</span>
          <span>{settlers} ос.</span>
        </p>
      )}
      {lots.length === 0 && passengers.length === 0 && settlers === 0 ? (
        <p className="text-sm text-stone-500">Порожньо.</p>
      ) : (
        <ul className="text-sm">
          {lots.map((id) => (
            <li key={id} className="flex justify-between tabular-nums">
              <span className="text-stone-900">
                {GOODS[id].name}
                <ContrabandMark quantity={player.cargo[id].smuggled ?? 0} />
              </span>
              <span>{formatAmount(player.cargo[id].quantity)} од.</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
