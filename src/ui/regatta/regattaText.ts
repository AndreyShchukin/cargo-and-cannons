import { GOODS } from '../../data/goods.ts'
import { PORT_FROM, PORTS, portTo } from '../../data/ports.ts'
import { NEWS_DAYS, RACE_TRIES } from '../../data/regatta.ts'
import { SHORTAGE_NAMES } from '../../engine/towns.ts'
import { newsCause, type BestDeal, type RaceTerms } from '../../state/regatta.ts'
import { formatDucats } from '../format.ts'

/** «Гданськ: блокада. Дорого купують сукно, до 20-го дня.» */
export const newsText = ({ news }: RaceTerms): string =>
  `${PORTS[news.portId].name}: ${SHORTAGE_NAMES[newsCause(news.goodId)]}. Там добре платять за товар «${GOODS[news.goodId].name}», до ${NEWS_DAYS}-го дня.`

/** «прянощі зі Стамбула до Генуї, +2 140 дукатів» */
export const dealText = ({ goodId, from, to, profit }: BestDeal): string =>
  `${GOODS[goodId].name.toLowerCase()} ${PORT_FROM[from]} ${portTo(to)}, +${formatDucats(Math.round(profit))}`

export const triesText = (left: number): string => {
  if (left === 0) return 'Спроби цього тижня скінчилися. Нова регата почнеться в понеділок.'
  return `${left === 1 ? 'Лишилася 1 спроба' : `Лишилося ${left} спроби`} з ${RACE_TRIES}, рахується найкраща`
}
