import { GOOD_IDS, GOODS } from '../../data/goods.ts'
import { buyCost, sellRevenue } from '../../engine/market.ts'
import { TRADE_SPREAD } from '../../engine/trade.ts'
import {
  dockedPort,
  type GameState,
  type Location,
  type MarketSighting,
  type VoyagePlan,
} from '../../state/game.ts'
import { formatAmount, formatDays, formatPrice } from '../format.ts'
import { placeName } from '../useGame.ts'

type VoyagePanelProps = {
  game: GameState
  /** A port or a point at sea picked on the map. */
  target: Location | undefined
  plan: VoyagePlan | undefined
  onSail: (destination: Location) => void
}

/** In port: the way to the picked place, and the prices last seen there. */
export const VoyagePanel = ({ game, target, plan, onSail }: VoyagePanelProps) => {
  if (!target) {
    return (
      <p className="text-slate-400">
        Обери порт або будь-яку точку моря на карті, щоб побачити шлях і ціни.
      </p>
    )
  }
  const isHere = target.kind === 'port' && dockedPort(game) === target.portId
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold text-amber-100">
        {target.kind === 'sea' && !plan ? 'Суходіл' : placeName(target)}
      </h2>
      {plan && (
        <>
          <p className="text-slate-300">
            {formatDays(plan.days)} у морі, {formatAmount(plan.path.distance)} миль
          </p>
          <button
            type="button"
            onClick={() => onSail(target)}
            className="rounded bg-amber-500 px-4 py-2 font-semibold text-slate-900 hover:bg-amber-400"
          >
            Відплисти
          </button>
        </>
      )}
      {!plan && isHere && <p className="text-amber-200">Ти тут.</p>}
      {!plan && !isHere && <p className="text-rose-300">Туди морем не дістатись.</p>}
      {plan && target.kind === 'port' && (
        <SightingTable game={game} sighting={game.seenMarkets[target.portId]} />
      )}
    </div>
  )
}

type SightingTableProps = {
  game: GameState
  sighting: MarketSighting | undefined
}

const SightingTable = ({ game, sighting }: SightingTableProps) => {
  if (!sighting) {
    return <p className="text-sm text-slate-400">Ти ще не був тут, ціни невідомі.</p>
  }
  const daysAgo = game.day - sighting.day
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-slate-400">
        Ціни з останнього візиту: {daysAgo === 0 ? 'сьогодні' : `${formatDays(daysAgo)} тому`} (день{' '}
        {sighting.day}).
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-slate-400">
            <th className="py-1 text-left font-normal">Товар</th>
            <th className="px-2 text-right font-normal">Купити</th>
            <th className="pl-2 text-right font-normal">Продати</th>
          </tr>
        </thead>
        <tbody>
          {GOOD_IDS.map((goodId) => {
            const stock = sighting.stocks[goodId]
            const sellPrice = sellRevenue(goodId, stock, 1) * (1 - TRADE_SPREAD)
            const lot = game.player.cargo[goodId]
            const sellTone =
              lot.quantity === 0
                ? ''
                : sellPrice >= lot.averageCost
                  ? 'text-emerald-300'
                  : 'text-rose-300'
            return (
              <tr key={goodId} className="border-t border-slate-700/60">
                <td className="py-1 text-amber-100">{GOODS[goodId].name}</td>
                <td className="px-2 text-right tabular-nums">
                  {formatPrice(buyCost(goodId, stock, 1))}
                </td>
                <td className={`pl-2 text-right tabular-nums ${sellTone}`}>
                  {formatPrice(sellPrice)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-xs text-slate-500">
        Зеленим: продаж там дорожчий за твою закупівлю, червоним: дешевший. Ціни могли змінитися.
      </p>
    </div>
  )
}
