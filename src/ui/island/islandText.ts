import type { GoodId } from '../../data/goods.ts'
import {
  BUILDING_IDS,
  BUILDINGS,
  CAMP_GRAIN_ROOM,
  STOREHOUSE_GRAIN_ROOM,
  type BuildingId,
} from '../../data/island.ts'
import {
  grainDays,
  isCampComplete,
  lacking,
  type Island,
  type IslandEvent,
  type Site,
} from '../../engine/island.ts'
import type { IslandLetter } from '../../state/island.ts'
import { formatDays } from '../format.ts'

/** Everything the island says. No text tells who the captain is, nor whether a man or a woman. */

export const ISLAND_NAME = 'Острів Святого Брендана'

export type Line = { text: string; who: string }

const ILSE = 'Ілзе, повитуха'
const TOME = 'Томе, корабельний тесля'
const BEATRIS = 'Беатріс, колишня черниця'

/** Goods as they are counted: «25 дерева», «30 зерна». */
const GOOD_OF: Partial<Record<GoodId, string>> = { wood: 'дерева', grain: 'зерна' }

/** «15 дерева, 30 зерна» */
export const listGoods = (goods: readonly { goodId: GoodId; units: number }[]): string =>
  goods.map(({ goodId, units }) => `${units} ${GOOD_OF[goodId] ?? 'од.'}`).join(', ')

type BuildingText = { why: string; gives: string; line: Line }

export const BUILDING_TEXT: Record<BuildingId, BuildingText> = {
  well: {
    why: 'Стару криницю завалило камінням, але вода на дні є. Потрібні зруб і дашок.',
    gives:
      'свіжу воду для твоєї команди. На острові хворі одразу одужують, а дні в морі рахуються заново.',
    line: { text: 'Дощову воду ми вже ділимо кухлями. Почни з криниці.', who: ILSE },
  },
  store: {
    why: 'Стіни старого міста ще міцні. Їм потрібен дах.',
    gives: `місце для їжі на ${formatDays(STOREHOUSE_GRAIN_ROOM)} замість ${CAMP_GRAIN_ROOM}.`,
    line: { text: 'Спершу дах для зерна. Ми під парусиною потерпимо.', who: ILSE },
  },
  garden: {
    why: 'На схилі над берегом добра земля. Потрібні огорожа та насіння.',
    gives: 'свої овочі й хліб. Привезеного зерна табору вистачатиме вдвічі довше.',
    line: { text: 'У монастирі я доглядала грядки. Чайок там не було.', who: BEATRIS },
  },
}

/** A building's state in a word or two, for its card. */
export const siteStatus = (site: Site, id: BuildingId): string => {
  if (site.builtOn !== undefined) return 'Збудовано'
  if (site.daysLeft !== undefined) return `Ще ${formatDays(site.daysLeft)}`
  return Object.keys(site.given).length > 0 ? 'Бракує' : id === 'garden' ? 'Чекають' : 'Чекає'
}

export const EVENT_TITLE = (event: IslandEvent): string => {
  switch (event.kind) {
    case 'landing':
      return 'Повернення'
    case 'built':
      return BUILDINGS[event.building].name
    case 'winter':
      return 'Перша зима'
  }
}

const BUILT_NEWS: Record<BuildingId, string> = {
  well: 'Криниця готова. Вода холодна й прісна, черга з кухлями стояла до вечора.',
  store: 'Склад під дахом. Томе прибив останню дошку й заснув просто на ній.',
  garden: 'Городи зійшли. Беатріс поставила опудало, але чайки його не бояться.',
}

export const eventNews = (event: IslandEvent): string => {
  switch (event.kind) {
    case 'landing':
      return 'Вітрило першим помітив Ніно й задзвонив у дзвін. На берег збіглися всі сорок.'
    case 'built':
      return BUILT_NEWS[event.building]
    case 'winter':
      return event.isGood
        ? 'Перша зима позаду. Хліба вистачило, і ввечері біля вогню знову співають.'
        : 'Перша зима позаду. Хліба бракувало, рятувала риба. Але всі сорок тут.'
  }
}

/** What someone in the camp says today, by how things stand. */
export const campLine = (island: Island): Line => {
  if (grainDays(island) === 0)
    return { text: 'Сьогодні знову риба. Діти питають, коли буде хліб.', who: ILSE }
  if (isCampComplete(island))
    return { text: 'Це вже не табір. Час думати, як назвати місто.', who: ILSE }
  const isWorking = BUILDING_IDS.some((id) => island.sites[id].daysLeft !== undefined)
  if (isWorking)
    return { text: 'Дошки сухі, руки є. Не заважай, і все буде рівно.', who: TOME }
  if (BUILDING_IDS.every((id) => lacking(island, id).length === BUILDINGS[id].needs.length))
    return { text: 'Сорок людей і жодного даху. Скажи, з чого почнемо.', who: ILSE }
  return { text: 'Зерно я міряю щоранку сама. Так усім спокійніше.', who: ILSE }
}

/** Whether some building still waits for wood. */
const needsWood = (island: Island): boolean =>
  BUILDING_IDS.some(
    (id) =>
      island.sites[id].builtOn === undefined &&
      lacking(island, id).some(({ goodId }) => goodId === 'wood'),
  )

export type Letter = { title: string; lines: readonly string[]; button: string }

export const letterText = (letter: IslandLetter, island: Island | undefined): Letter => {
  if (letter === 'summons' || !island)
    return {
      title: 'Лист без печатки',
      lines: [
        'Ми не знайомі. Але в порту кажуть, що ти тримаєш слово.',
        'Нас сорок, і живемо ми на острові, якого ніхто не може знайти двічі. Є стіни, є дзвін, є люди. Немає зерна й дощок.',
        'Дорогу намальовано на звороті. Запам’ятай її та спали листа.',
      ],
      button: 'Позначити на карті',
    }
  const days = grainDays(island)
  return {
    title: 'Лист з острова',
    lines: [
      `${island.sites.store.builtOn === undefined ? 'Парусина тримається.' : 'Дах тримається.'} ${
        days > 0
          ? `Дров на місяць, борошна на ${formatDays(days)}, якщо Ніно перестане годувати чайок.`
          : 'Дров на місяць, борошна немає зовсім. Їмо рибу, чайки ображені.'
      }`,
      `${days > 0 && needsWood(island) ? 'Привези дерева.' : 'Привези зерна.'} І не кажи нікому, скільки нас.`,
    ],
    button: 'Сховати листа',
  }
}
