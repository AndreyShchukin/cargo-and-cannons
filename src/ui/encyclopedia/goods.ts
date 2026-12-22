import { GOOD_IDS, GOODS, type Good, type GoodId } from '../../data/goods.ts'
import { PERISHABLES } from '../../data/perishables.ts'
import {
  MARKET_SCALE,
  PORTS,
  PORT_IDS,
  isPortOpen,
  type GoodRole,
  goodRole,
} from '../../data/ports.ts'
import { REGIONS } from '../../data/regions.ts'
import { WORKSHOPS } from '../../data/workshops.ts'
import { MAX_PRICE_FACTOR, MIN_PRICE_FACTOR } from '../../engine/market.ts'
import { formatAmount, formatDays } from '../format.ts'
import { GOOD_STORIES } from './goodStories.ts'
import type { Article, LinkRow, Tip } from './types.ts'
import { share } from './words.ts'

/** Where the workshops stand, for the end of a sentence. */
const PORT_IN = { gdansk: 'у Гданську', madeira: 'на Мадейрі' } as const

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
  for (const workshop of Object.values(WORKSHOPS)) {
    const place = { icon: 'chest', title: workshop.name } as const
    if (workshop.input === id)
      tips.push({
        ...place,
        text: `Сировина для майстерні: ${workshop.inputPerOutput} од. дають 1 од. товару «${GOODS[workshop.output].name}».`,
      })
    if (workshop.output === id)
      tips.push({
        ...place,
        text: `Свій товар: до ${workshop.outputPerDay} од. на день. Стоїть ${PORT_IN[workshop.portId]}.`,
      })
  }
  tips.push({
    icon: 'sail',
    title: 'Далеко дорожче',
    text: 'Що далі від батьківщини товару, то вища його ціна.',
  })
  return tips
}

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
        text: `${[...new Set([good.home, ...good.markets])].map((region) => REGIONS[region].name).join(', ')}. В інших краях його куплять, якщо привезеш.`,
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
