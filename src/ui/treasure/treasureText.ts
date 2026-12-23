import { PORT_FROM } from '../../data/ports.ts'
import { RELICS, type Relic, type RelicId, type RelicPower } from '../../data/relics.ts'
import { bearingsOf, type MapSource, type TreasureMap } from '../../engine/treasure.ts'
import { formatAmount } from '../format.ts'

/** «Корабель іде на 4 % швидше»: the relic's effect with its figures put in. */
export const relicEffect = (id: RelicId): string => {
  const { effect, powers }: Relic = RELICS[id]
  return effect.replace(
    /\{(\w+)\}/g,
    (_, power: RelicPower) => `${Math.round((powers[power] ?? 0) * 100)}%`,
  )
}

/** Clockwise from the north, as `bearingsOf` counts them. */
const DIRECTIONS = [
  'на північ',
  'на північний схід',
  'на схід',
  'на південний схід',
  'на південь',
  'на південний захід',
  'на захід',
  'на північний захід',
] as const

/** «на південний захід від Севільї», and how far once a pilot has said it. */
export const whereabouts = (map: TreasureMap): string => {
  const { portId, miles, direction } = bearingsOf(map)
  const from = `${DIRECTIONS[direction]} від ${PORT_FROM[portId].replace(/^(зі|із|з) /, '')}`
  return map.hinted ? `${from}, миль за ${formatAmount(Math.round(miles / 10) * 10)}` : from
}

export const FOUND_STORY: Record<MapSource, string> = {
  bottle: 'Марсовий помітив у хвилях запечатану пляшку. Усередині сухий клапоть пергаменту.',
  wreck: 'Серед уламків плавала капітанська скринька. На дні лежав клапоть пергаменту.',
  pirate: 'У каюті переможеного пірата за обшивкою знайшли клапоть пергаменту.',
  pilot: 'Старий лоцман озирнувся і посунув по столу клапоть пергаменту.',
}
