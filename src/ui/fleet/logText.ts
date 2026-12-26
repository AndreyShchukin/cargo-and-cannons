import { NPCS } from '../../data/fleet.ts'
import { GOODS } from '../../data/goods.ts'
import { PORTS } from '../../data/ports.ts'
import type { ConvoyLogEntry, ConvoyNote } from '../../engine/convoys.ts'
import { formatAmount } from '../format.ts'

const dealsText = (deals: ConvoyLogEntry['sold']): string =>
  deals
    .map(
      ({ goodId, units, ducats }) =>
        `${GOODS[goodId].name.toLowerCase()} ${units} за ${formatAmount(ducats)}`,
    )
    .join(', ')

const unitsText = (deals: ConvoyLogEntry['sold']): string =>
  deals.map(({ goodId, units }) => `${GOODS[goodId].name.toLowerCase()} ${units}`).join(', ')

const NOTE_TEXT = {
  'no-gold': 'не вистачило грошей на закупівлю',
  unpaid: 'людям не заплатили',
  quit: 'капітан пішов, бо не платили',
  'no-path': 'не знайшов шляху морем',
  escaped: 'утік від піратів',
  'beat-pirates': 'відбився від піратів',
  robbed: 'пірати забрали весь вантаж',
  repaired: 'полагодив корпус на верфі',
  recalled: 'прибув за наказом, чекає',
  dismissed: 'команду розпущено, корабель стоїть у порту',
  promoted: 'капітан піднявся в рівні',
} as const satisfies Record<ConvoyNote, string>

export const logLine = (entry: ConvoyLogEntry): string => {
  const where = entry.pirate
    ? `У морі, ${NPCS[entry.pirate].name}: `
    : entry.given
      ? 'Острів: '
      : entry.port
        ? `${PORTS[entry.port].name}: `
        : ''
  const parts = [
    entry.sold.length > 0 ? `продав ${dealsText(entry.sold)}` : '',
    entry.bought.length > 0 ? `купив ${dealsText(entry.bought)}` : '',
    entry.stored ? `здав на склад ${unitsText(entry.stored)}` : '',
    entry.given && entry.given.length > 0 ? `віддав ${unitsText(entry.given)}` : '',
    entry.loaded ? `узяв зі складу ${unitsText(entry.loaded)}` : '',
    entry.note === 'promoted' && entry.level
      ? `капітан досяг рівня ${entry.level}`
      : entry.note
        ? NOTE_TEXT[entry.note]
        : '',
  ].filter(Boolean)
  return `${where}${parts.length > 0 ? parts.join('; ') : 'нічого не вигідно'}`
}
