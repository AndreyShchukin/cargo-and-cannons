import { GOODS } from '../../data/goods.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import {
  eventEffect,
  SHORTAGE_NAMES,
  supplyLevel,
  supplyRatio,
  TOWN_CLASS_NAMES,
  townClass,
  townSize,
  townTrend,
  type SupplyLevel,
  type TownTrend,
} from '../../engine/towns.ts'
import type { GameState } from '../../state/game.ts'
import { formatDays, formatDucats } from '../format.ts'
import type { StallView } from './stallView.ts'

export const NEED_TEXT = {
  plenty: 'місту вдосталь',
  enough: 'місту вистачає',
  short: 'місту бракує',
} as const satisfies Record<SupplyLevel, string>

/** What the merchant says while the goods lie on the table, or before any do. */
export const merchantLine = (view: StallView, deal: number): string => {
  const total = formatDucats(view.quote(deal))
  if (deal > 0) return view.mood === 'dear' ? `Менше ніж за ${total} не віддам.` : `Віддам за ${total}. По руках?`
  if (deal < 0) return view.need === 'short' ? `Місту цього бракує! Даю ${total}.` : `Беру, даю ${total}. По руках?`
  if (view.level === 0)
    return view.lot.quantity > 0 ? 'Моє розпродано. Зате твоє куплю радо.' : 'Усе розпродано, капітане. Зайди за кілька днів.'
  if (view.limits.buy === 0 && view.lot.quantity === 0) return 'Подивись, товар добрий. Але взяти тобі нікуди або нема за що.'
  if (view.mood === 'cheap') return 'Товару повно, віддаю дешево. Клади на стіл!'
  if (view.mood === 'dear') return 'Товару обмаль, тож і ціна висока. Маєш свій? Куплю.'
  return 'Торкнись товару або перетягни його на стіл.'
}

const TREND_LINE = {
  up: 'росте',
  down: 'занепадає',
  steady: 'тримається',
} as const satisfies Record<TownTrend, string>

const listed = (names: readonly string[]): string => names.map((name) => name.toLowerCase()).join(', ')

/** What the crier shouts on the square, one cry after another. */
export const crierLines = (game: GameState, portId: PortId): string[] => {
  const size = townSize(game.towns, portId)
  const trend = townTrend(game.market, game.towns, portId)
  const wanted = (level: SupplyLevel) =>
    PORTS[portId].consumes
      .filter((goodId) => supplyLevel(supplyRatio(game.market, portId, goodId, size)) === level)
      .map((goodId) => GOODS[goodId].name)
  const short = wanted('short')
  const enough = wanted('enough')
  const plenty = wanted('plenty')
  const shortage = game.towns?.[portId]?.shortage
  const news =
    shortage && game.day < shortage.until
      ? `Слухайте всі! ${SHORTAGE_NAMES[shortage.cause]}: ${eventEffect(shortage, GOODS[shortage.good].name)} ще ${formatDays(shortage.until - game.day)}.`
      : undefined
  return [
    ...(news ? [news] : []),
    `${TOWN_CLASS_NAMES[townClass(size)]} ${TREND_LINE[trend]}. ${short.length > 0 ? `Бракує: ${listed(short)}.` : 'Усього, що треба, вистачає.'}`,
    ...(enough.length > 0 ? [`Місто їсть і носить щодня, поки вистачає: ${listed(enough)}.`] : []),
    ...(plenty.length > 0 ? [`Удосталь: ${listed(plenty)}.`] : []),
    'Возіть більше, ніж треба, і місто ростиме: платитиме більше, і оренда домів зросте.',
  ]
}
