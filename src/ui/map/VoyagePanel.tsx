import { PortAffiliation, PortIntelligence } from './PortTooltip.tsx'
import { portArt } from '../portArt.ts'
import { chartArt } from './chartArt.ts'
import { GOOD_IDS, GOODS } from '../../data/goods.ts'
import { buyCost, pricingAt, sellRevenue } from '../../engine/market.ts'
import { rationFactorOf } from '../../engine/career.ts'
import { isShortHanded } from '../../engine/crew.ts'
import { foodDays } from '../../engine/supplies.ts'
import { isPortOpen, type PortId } from '../../data/ports.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import {
  dockedPort,
  termsIn,
  type GameState,
  type Location,
  type MarketSighting,
  type VoyagePlan,
} from '../../state/game.ts'
import { formatAmount, formatDays, formatPrice } from '../format.ts'
import { TradeBadge } from '../Licence.tsx'
import { grainDays, ageOf, isIslandPoint, type Island } from '../../engine/island.ts'
import { PLAGUE_TEXT, placeName } from '../useGame.ts'
import { openOceanMiles } from '../../engine/openSea.ts'
import { COASTAL_SHIP_OCEAN_STORMS } from '../../data/events.ts'
import { GAIN_TEXT, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'

type VoyagePanelProps = {
  game: GameState
  /** A port or a point at sea picked on the map. */
  target: Location | undefined
  plan: VoyagePlan | undefined
  onClear?: () => void
  onSail: (destination: Location) => void
  onPickIsland?: () => void
}

/** In port: the way to the picked place, and the prices last seen there. */
export const VoyagePanel = ({ game, target, plan, onSail, onClear, onPickIsland }: VoyagePanelProps) => {
  if (!target) {
    return (
      <>
        <div className="chart-prompt">
          <img src={chartArt.compass} alt="" />
          <div>
            <h2>Прокласти курс</h2>
            <p>Обери порт або точку в морі</p>
          </div>
        </div>
        {game.island && onPickIsland && (
          <button
            type="button"
            onClick={onPickIsland}
            className="chart-island-link pointer-events-auto"
          >
            <span className="font-semibold">На острові</span> {campNote(game.island)}
          </button>
        )}
      </>
    )
  }
  const sighting = target.kind === 'port' && game.seenMarkets[target.portId]
  const panorama = target.kind === 'port' && portArt(target.portId)
  const heading = (
    <div className="chart-destination">
      {panorama && <img src={panorama} alt="" />}
      <h2>{target.kind === 'sea' && !plan ? 'Суходіл' : placeName(target)}</h2>
      {onClear && (
        <button type="button" aria-label="Скасувати вибір" onClick={onClear}>×</button>
      )}
    </div>
  )
  const isHere = target.kind === 'port' && dockedPort(game) === target.portId
  if (target.kind === 'port' && !isPortOpen(target.portId)) {
    return (
      <div className="flex flex-col gap-3">
        {heading}
        <p className={LOSS_TEXT}>{PLAGUE_TEXT}</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {heading}
      {target.kind === 'port' && (
        <TradeBadge key={target.portId} game={game} portId={target.portId} days={plan?.days ?? 0} />
      )}
      {game.island && target.kind === 'sea' && isIslandPoint(target.at) && (
        <p className="text-stone-700">{campNews(game.island)}</p>
      )}
      {plan && isShortHanded(game.crew, game.ship.type) && <ShortHanded game={game} />}
      {plan && !isShortHanded(game.crew, game.ship.type) && (
        <>
          <p className="text-stone-700">
            {formatDays(plan.days)} у морі, {formatAmount(plan.path.distance)} миль
          </p>
          <FoodWarning game={game} days={plan.days} />
          <OceanWarning game={game} plan={plan} />
          <button type="button" onClick={() => onSail(target)} className={`chart-sail ${SEAL_BUTTON}`}>
            Відплисти
          </button>
        </>
      )}
      {!plan && isHere && <p className="text-amber-800">Ти тут.</p>}
      {!plan && !isHere && <p className={LOSS_TEXT}>Туди морем не дістатись.</p>}
      {plan && target.kind === 'port' && (
        <>
          <details key={target.portId} className="chart-intel">
            <summary>Відомості про порт</summary>
            <PortAffiliation game={game} portId={target.portId} />
            <PortIntelligence game={game} portId={target.portId} />
          </details>
          {sighting ? (
            <details key={`prices-${target.portId}`} className="chart-intel">
              <summary>Відомі ціни</summary>
              <SightingTable game={game} portId={target.portId} sighting={sighting} />
            </details>
          ) : (
            <p className="text-sm text-stone-500">Ти ще не був тут, ціни невідомі.</p>
          )}
        </>
      )}
    </div>
  )
}

/** How the camp stands, as far as the captain can reckon it from here. */
const campNote = (island: Island): string => {
  if (island.landedOn === undefined) return 'чекають зерна'
  const days = grainDays(island)
  return days > 0 ? `їжі на ${formatDays(days)}` : 'хліб скінчився'
}

const campNews = (island: Island): string => {
  if (island.landedOn === undefined) return 'Сорок людей чекають на зерно й дерево.'
  const days = grainDays(island)
  const place = ['в таборі', 'в селі', 'в містечку'][ageOf(island)] ?? 'на острові'
  return days > 0
    ? `За твоїми підрахунками, хліба ${place} ще на ${formatDays(days)}.`
    : `За твоїми підрахунками, хліб ${place} вже скінчився.`
}

/** The food would run out before the end of the voyage: say so before the ship sails. */
const FoodWarning = ({ game, days }: { game: GameState; days: number }) => {
  const food = foodDays(game.stores, game.crew, rationFactorOf(game.career))
  if (food >= days) return null
  return (
    <p className={`text-sm ${LOSS_TEXT}`}>
      Провізії лише на {formatDays(food)}. Поповни комору на пристані, інакше в морі матроси почнуть
      гинути від голоду.
    </p>
  )
}

/** A coastal ship bound across the open ocean: say how much rougher it will be. */
const OceanWarning = ({ game, plan }: { game: GameState; plan: VoyagePlan }) => {
  const ship = SHIP_TYPES[game.ship.type]
  if (ship.oceanGoing) return null
  const miles = openOceanMiles(plan.path)
  if (miles === 0) return null
  return (
    <p className={`text-sm ${LOSS_TEXT}`}>
      {ship.name} — прибережне судно: {formatAmount(miles)} миль шляху відкритим океаном, а шторми
      там для неї у {String(COASTAL_SHIP_OCEAN_STORMS).replace('.', ',')} раза частіші.
    </p>
  )
}

/** Too few hands to sail: the way out is through the tavern. */
const ShortHanded = ({ game }: { game: GameState }) => {
  const { min } = SHIP_TYPES[game.ship.type].crew
  return (
    <p className={LOSS_TEXT}>
      Замало матросів, щоб вийти в море: на борту {game.crew.sailors}, потрібно щонайменше {min}.
      Найми ще {min - game.crew.sailors} у таверні.
    </p>
  )
}

type SightingTableProps = {
  game: GameState
  portId: PortId
  sighting: MarketSighting
}

const SightingTable = ({ game, portId, sighting }: SightingTableProps) => {
  const daysAgo = game.day - sighting.day
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-stone-500">
        Відомості про ціни отримано {daysAgo === 0 ? 'сьогодні' : `${formatDays(daysAgo)} тому`} (день{' '}
        {sighting.day}).
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-stone-500">
            <th className="py-1 text-left font-normal">Товар</th>
            <th className="px-2 text-right font-normal">Купити</th>
            <th className="pl-2 text-right font-normal">Продати</th>
          </tr>
        </thead>
        <tbody>
          {GOOD_IDS.map((goodId) => {
            const stock = sighting.stocks[goodId]
            const pricing = pricingAt(portId, goodId)
            const sellPrice =
              sellRevenue(goodId, stock, 1, pricing) * (1 - termsIn(game, portId).spread)
            const lot = game.player.cargo[goodId]
            const sellTone =
              lot.quantity === 0 ? '' : sellPrice >= lot.averageCost ? GAIN_TEXT : LOSS_TEXT
            return (
              <tr key={goodId} className="border-t border-amber-900/20">
                <td className="py-1 text-stone-900">{GOODS[goodId].name}</td>
                <td className="px-2 text-right tabular-nums">
                  {formatPrice(
                    buyCost(goodId, stock, 1, pricing) * (1 - termsIn(game, portId).buyDiscount),
                  )}
                </td>
                <td className={`pl-2 text-right tabular-nums ${sellTone}`}>
                  {formatPrice(sellPrice)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-xs text-stone-500">
        Зеленим: продаж там дорожчий за твою закупівлю, червоним: дешевший. Ціни могли змінитися.
      </p>
    </div>
  )
}
