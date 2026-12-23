import { BANKS, hasBank } from '../../data/bank.ts'
import { GOODS, type GoodId } from '../../data/goods.ts'
import { isColonialPort } from '../../data/licences.ts'
import {
  BIG_MARKETS,
  PORTS,
  PORT_IDS,
  isPortOpen,
  tradedGoods,
  type Port,
  type PortId,
} from '../../data/ports.ts'
import { REGION_IDS, REGIONS } from '../../data/regions.ts'
import { HOUSE_PRICES, houseRent, MANOR_PRICE, MANORS, manorYield } from '../../data/realEstate.ts'
import { SHIP_TYPES, SHIPYARD_TYPES } from '../../data/ships.ts'
import { PORT_STATE, STATES } from '../../data/states.ts'
import { SAILOR_POOL } from '../../data/crew.ts'
import { PORT_GAME, TAVERN_GAMES } from '../../data/tavernGames.ts'
import { barrelPrice, CHEAP_FOOD_PORTS } from '../../data/supplies.ts'
import { WORKSHOPS, type Workshop } from '../../data/workshops.ts'
import { formatAmount } from '../format.ts'
import { PORT_STORIES } from './portStories.ts'
import type { Article, Detail, LinkRow, Tip } from './types.ts'
import { share } from './words.ts'

export const goodLinks = (label: string, goods: readonly GoodId[]): LinkRow => ({
  label,
  links: goods.map((id) => ({ name: GOODS[id].name, to: { chapter: 'goods', article: id } })),
})

/** What sets this port apart from the others; most have only one or two such things. */
const portTips = (portId: PortId): Tip[] => {
  const tips: Tip[] = []
  if (!isPortOpen(portId))
    tips.push({ icon: 'warning', title: 'Чума', text: 'Порт закритий: кораблів не приймають.' })
  if (BIG_MARKETS.includes(portId))
    tips.push({
      icon: 'scales',
      title: 'Великий ринок',
      text: 'Ціни повільніше реагують на великі партії.',
    })
  if (hasBank(portId))
    tips.push({
      icon: 'coin',
      title: 'Є банк',
      text: 'Можна взяти позику або покласти гроші під відсоток.',
    })
  if (isColonialPort(portId))
    tips.push({
      icon: 'scroll',
      title: 'Колонія Іспанії',
      text: 'Потрібна ліцензія або дружба з короною, інакше лишаються контрабандисти.',
    })
  for (const workshop of Object.values<Workshop>(WORKSHOPS))
    if (workshop.portId === portId)
      tips.push({
        icon: 'chest',
        title: workshop.name,
        text: `Сировина: ${workshop.inputs.map(({ goodId }) => GOODS[goodId].name.toLowerCase()).join(' і ')}. Робить ${GOODS[workshop.output].name.toLowerCase()}.`,
      })
  if (CHEAP_FOOD_PORTS.includes(portId))
    tips.push({ icon: 'bread', title: 'Дешева провізія', text: 'Тут варто наповнити комору.' })
  tips.push({
    icon: 'chest',
    title: MANORS[portId].name,
    text: `Земля біля міста. Щодня дає: ${GOODS[MANORS[portId].good].name.toLowerCase()}.`,
  })
  return tips
}

const portDetails = (id: PortId): Detail[] => {
  const manor = MANORS[id]
  return [
    {
      label: 'На ринку',
      text: `${tradedGoods(id)
        .map((goodId) => GOODS[goodId].name.toLowerCase())
        .join(', ')}. Привезене з інших країв теж куплять.`,
    },
    { label: 'Оренда', text: `Один будинок приносить близько ${houseRent(id)} дук. на день.` },
    {
      label: manor.name,
      text: `${formatAmount(MANOR_PRICE)} дук. Щодня дає ${manorYield(id)} од.: ${GOODS[manor.good].name.toLowerCase()}. Потрібні склад і дружба з країною.`,
    },
    { label: 'Матроси', text: `У людний день у таверні до ${SAILOR_POOL[id]} охочих.` },
    { label: 'Провізія', text: `Бочка по ${barrelPrice(id)} дук.` },
    ...(hasBank(id)
      ? [
          {
            label: BANKS[id].name,
            text: `Звичайні ставки на рік: вклад ${share(BANKS[id].deposit)}, позика ${share(BANKS[id].loan)}. Щосезону вони міняються.`,
          },
        ]
      : []),
  ]
}

const portArticle = (id: PortId): Article => {
  const port: Port = PORTS[id]
  const stateId = PORT_STATE[id]
  const ships = SHIPYARD_TYPES[id]
  const gameId = PORT_GAME[id]
  return {
    id,
    name: port.name,
    note: STATES[stateId].name,
    group: REGIONS[port.region].name,
    picture: { kind: 'port', portId: id },
    about: PORT_STORIES[id].about,
    stats: [
      { icon: 'scales', label: 'Ринок', value: BIG_MARKETS.includes(id) ? 'великий' : 'звичайний' },
      { icon: 'coin', label: 'Банк', value: hasBank(id) ? 'є' : 'немає' },
      { icon: 'chest', label: 'Будинок, дук.', value: formatAmount(HOUSE_PRICES[id]) },
    ],
    links: [
      goodLinks('Дешево купити', port.produces),
      goodLinks('Вигідно продати', port.consumes),
      {
        label: 'Верф будує',
        links: ships.map((type) => ({
          name: SHIP_TYPES[type].name,
          to: { chapter: 'ships' as const, article: type },
        })),
      },
      {
        label: 'Гра в таверні',
        links: gameId
          ? [{ name: TAVERN_GAMES[gameId].name, to: { chapter: 'games', article: gameId } }]
          : [],
      },
      {
        label: 'Чий порт',
        links: [{ name: STATES[stateId].name, to: { chapter: 'states', article: stateId } }],
      },
    ],
    tips: portTips(id),
    details: isPortOpen(id)
      ? portDetails(id)
      : [
          {
            label: 'Чому закритий',
            text: 'Кораблі не заходять, доки в місті чума. На карті порт видно, але зайти не можна.',
          },
        ],
    history: PORT_STORIES[id].history,
  }
}

/** Ports by the regions of the world, Europe first. */
export const PORT_ARTICLES: readonly Article[] = REGION_IDS.flatMap((region) =>
  PORT_IDS.filter((id) => PORTS[id].region === region).map(portArticle),
)
