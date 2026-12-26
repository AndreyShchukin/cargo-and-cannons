import { PORTS } from '../../data/ports.ts'
import { MERCHANT_DAYS, NEWCOMERS, type SecrecyZone } from '../../data/secrecy.ts'
import type { SecrecyChange, SecrecyReason } from '../../engine/secrecy.ts'
import { formatDays } from '../format.ts'

/** What the town says of its secret. */

export const ZONE_NAME: Record<SecrecyZone, string> = {
  legend: 'Легенда',
  rumours: 'Чутки',
  sought: 'Шукають',
  known: 'Відома',
}

/** What each level brings, in a sentence or two. */
export const ZONE_TEXT: Record<SecrecyZone, string> = {
  legend: 'Острів вважають вигадкою п’яних моряків. Чужі сюди не заходять.',
  rumours: `Про острів говорять у тавернах. Раз на ${formatDays(MERCHANT_DAYS.rumours ?? 0)} заходить чужий купець.`,
  sought: `Острів шукають. Купець буває раз на ${formatDays(MERCHANT_DAYS.sought ?? 0)}, а щомісяця самі приходять ${NEWCOMERS.sought} людей. Поблизу чатує піратська шебека.`,
  known: `Сюди знають дорогу. Купець заходить щотижня, а щомісяця самі приходять ${NEWCOMERS.known} людей. Можливий набіг.`,
}

const REASON: Record<SecrecyReason, string> = {
  settlers: 'Привезені переселенці',
  fleet: 'Твій корабель із припасами',
  boat: 'Човен із туману',
  merchant: 'Чужий купець у гавані',
  sighted: 'Тебе бачили біля острова',
  light: 'Маяк світить',
  watch: 'Дозорці на темному березі',
  rumour: 'Фальшива чутка',
  brig: 'Тебе бачив королівський бриг',
  spy: 'Купець дона Енріке відплив',
  flag: 'Прапор над ратушею',
  coin: 'Монета міста пішла світом',
}

export const reasonText = ({ reason, portId }: Omit<SecrecyChange, 'day'>): string =>
  portId ? `${REASON[reason]}, ${PORTS[portId].name}` : REASON[reason]

/** «+5», «−2» */
export const signed = (change: number): string => `${change > 0 ? '+' : '−'}${Math.abs(change)}`

/** The false tale, as it goes round a tavern. */
export const TALES = [
  '«Острів? Та він на півночі, за льодами. Я сам там мерз.»',
  '«Мій кум його бачив. А тоді протверезів, і острова не стало.»',
  '«То був не острів, а кит. На ньому ще й борщ варили.»',
] as const
