import { GOOD_IDS, GOODS, type Good, type GoodId } from '../../data/goods.ts'
import { PERISHABLES } from '../../data/perishables.ts'
import {
  MARKET_SCALE,
  PORTS,
  PORT_IDS,
  isPortOpen,
  type GoodRole,
  goodRole,
  tradedGoods,
} from '../../data/ports.ts'
import { REGIONS } from '../../data/regions.ts'
import { WORKSHOPS, type Workshop } from '../../data/workshops.ts'
import { MAX_PRICE_FACTOR, MIN_PRICE_FACTOR } from '../../engine/market.ts'
import { formatAmount, formatDays, formatRatio } from '../format.ts'
import { GOOD_STORIES } from './goodStories.ts'
import type { Article, LinkRow, Tip } from './types.ts'
import { share } from './words.ts'

const portsBy = (label: string, goodId: GoodId, role: GoodRole): LinkRow => ({
  label,
  links: PORT_IDS.filter((id) => isPortOpen(id) && goodRole(id, goodId) === role).map((id) => ({
    name: PORTS[id].name,
    to: { chapter: 'ports', article: id },
  })),
})

const goodTips = (id: GoodId): Tip[] => {
  const tips: Tip[] = []
  const spoils = PERISHABLES[id]
  tips.push(
    spoils
      ? {
          icon: 'warning',
          title: 'Псується',
          text: `Після ${spoils.freshDays} днів у морі щодня пропадає ${share(spoils.dailyLoss)} вантажу.`,
        }
      : { icon: 'hourglass', title: 'Не псується', text: 'Можна везти хоч навколо світу.' },
  )
  for (const workshop of Object.values<Workshop>(WORKSHOPS)) {
    const place = { icon: 'chest', title: workshop.name } as const
    const input = workshop.inputs.find(({ goodId }) => goodId === id)
    if (input)
      tips.push({
        ...place,
        text: `Сировина для майстерні: ${formatRatio(input.perOutput)} од. на 1 од. товару «${GOODS[workshop.output].name}».`,
      })
    if (workshop.output === id)
      tips.push({
        ...place,
        text: `Свій товар: до ${formatRatio(workshop.outputPerDay)} од. на день. Порт: ${PORTS[workshop.portId].name}.`,
      })
  }
  tips.push({
    icon: 'sail',
    title: 'Далеко дорожче',
    text: 'Що далі від батьківщини товару, то вища його ціна.',
  })
  return tips
}

/** Regions that deal in the good every day, or the few ports that do. */
const dailyMarkets = ({ id, home, markets }: Good): string =>
  (markets.length > 0
    ? [...new Set([home, ...markets])].map((region) => REGIONS[region].name)
    : PORT_IDS.filter((port) => isPortOpen(port) && tradedGoods(port).includes(id)).map(
        (port) => PORTS[port].name,
      )
  ).join(', ')

const goodArticle = (id: GoodId): Article => {
  const good: Good = GOODS[id]
  const fresh = PERISHABLES[id]
  const makers = portsBy('Де дешево', id, 'produces')
  return {
    id,
    name: good.name,
    note: `${good.kind === 'crafted' ? 'виріб' : 'сировина'} · ${formatAmount(good.basePrice)} дук.`,
    group: REGIONS[good.home].name,
    picture: { kind: 'good', goodId: id },
    about: GOOD_STORIES[id].about,
    stats: [
      { icon: 'coin', label: 'Звичайна ціна, дук.', value: formatAmount(good.basePrice) },
      {
        icon: 'hourglass',
        label: 'Свіжий у морі',
        value: fresh ? formatDays(fresh.freshDays) : 'завжди',
      },
      { icon: 'scales', label: 'Вид', value: good.kind === 'crafted' ? 'виріб' : 'сировина' },
    ],
    links: [makers, portsBy('Де чекають', id, 'consumes')],
    tips: goodTips(id),
    details: [
      {
        label: 'Де торгують щодня',
        text: `${dailyMarkets(good)}. В інших краях його куплять, якщо привезеш.`,
      },
      {
        label: 'Де ще росте',
        text: good.grownIn
          ? `${good.grownIn.map((region) => REGIONS[region].name).join(', ')}: там він такий же дешевий, як удома.`
          : `Лише тут: ${REGIONS[good.home].name}.`,
      },
      {
        label: 'Межі ціни вдома',
        text: `Від ${formatAmount(good.basePrice * MIN_PRICE_FACTOR)} до ${formatAmount(good.basePrice * MAX_PRICE_FACTOR)} дук., залежно від запасів порту.`,
      },
      {
        label: 'Запас на ринку',
        text: `Звичайний ринок удома тримає близько ${formatAmount(good.referenceStock * MARKET_SCALE)} од., а де товар роблять, утричі більше.`,
      },
    ],
    history: GOOD_STORIES[id].history,
  }
}

/** Goods by the region they come from, in the market's own order. */
export const GOOD_ARTICLES: readonly Article[] = GOOD_IDS.map(goodArticle)
