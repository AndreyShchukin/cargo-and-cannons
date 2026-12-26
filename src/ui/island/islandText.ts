import { MINT_MOORING_FEE } from '../../data/freeCity.ts'
import { MOORING_FEE } from '../../data/freePort.ts'
import { GOODS, type GoodId } from '../../data/goods.ts'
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
import {
  BOAT_CREW,
  BOAT_FISH,
  BOAT_SILVER,
  MARKET_GRAIN_ROOM,
  type BoatChoice,
  type ResidentId,
} from '../../data/village.ts'
import type { KrukAnswer } from '../../engine/raiders.ts'
import { BELL_NEWS, DAWN_NEWS, FALLEN_NEWS } from './night/nightText.ts'
import { CROWN_NAME } from './crownText.ts'
import { CLEARED_NEWS, FIND_NEWS, PAGE_TEXT, pageNumber, PLACE_TEXT } from './oldQuarterText.ts'
import { saldanaLetter } from './saldanaText.ts'
import type { IslandLetter } from '../../state/island.ts'
import type { SaldanaAnswer } from '../../data/saldana.ts'
import {
  areGoalsMet,
  endingOf,
  hasCityFlag,
  saldanaOf,
  type Village,
} from '../../engine/village.ts'
import { formatDays, formatDucats } from '../format.ts'
import {
  COUNCIL_ASKS,
  COUNCIL_THANKS,
  ENDING_LINE,
  ENDING_NAME,
  ENDING_NEWS,
} from './ending/endingText.ts'

/** Everything the island says. No text tells who the captain is, nor whether a man or a woman. */

export const ISLAND_NAME = 'Острів Святого Брендана'

export type Line = { text: string; who: string }

export const ILSE = 'Ілзе, повитуха'
const ILSE_HEAD = 'Ілзе, голова ради'
const TOME = 'Томе, корабельний тесля'
const BEATRIS = 'Беатріс, колишня черниця'
const YUSUF = 'Юсуф, лоцман з Александрії'

export const RESIDENTS: Record<ResidentId, string> = {
  ilse: ILSE,
  tome: TOME,
  beatris: BEATRIS,
  yusuf: YUSUF,
}

/** Goods as they are counted: «25 дерева», «30 зерна». */
const GOOD_OF: Partial<Record<GoodId, string>> = {
  wood: 'дерева',
  grain: 'зерна',
  salt: 'солі',
  fish: 'риби',
  cloth: 'сукна',
  wine: 'вина',
  sugar: 'цукру',
  oliveOil: 'олії',
  glass: 'скла',
  brandy: 'бренді',
  soap: 'мила',
  spices: 'спецій',
  silk: 'шовку',
  porcelain: 'порцеляни',
  ivory: 'слонової кістки',
  tobacco: 'тютюну',
  indigo: 'індиго',
  coffee: 'кави',
  calico: 'ситцю',
  silver: 'срібла',
}

/** «15 дерева, 30 зерна» */
export const listGoods = (goods: readonly { goodId: GoodId; units: number }[]): string =>
  goods.map(({ goodId, units }) => `${units} ${GOOD_OF[goodId] ?? 'од.'}`).join(', ')

/** What a foreign merchant has brought, as it is told on the quay. */
const GOOD_BROUGHT: Partial<Record<GoodId, string>> = {
  spices: 'спеції',
  silk: 'шовк',
  porcelain: 'порцеляну',
  ivory: 'слонову кістку',
  tobacco: 'тютюн',
  indigo: 'індиго',
  coffee: 'каву',
  calico: 'ситець',
}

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
  market: {
    why: 'Людям треба десь міняти й купувати. Потрібні дошки на ятки та сіль, щоб в’ялити рибу.',
    gives: `покупців на твій товар, в’ялену рибу на продаж і місце для ${MARKET_GRAIN_ROOM} зерна.`,
    line: {
      text: 'Досі ми міняли ґудзики на рибу. Ґудзики скінчилися.',
      who: ILSE,
    },
  },
  tavern: {
    why: 'Стіни підніме Томе. Сукно піде на завіси й лави, щоб узимку не дуло.',
    gives: 'матросів, які підуть із тобою, і бочки з їжею для команди.',
    line: {
      text: 'Де таверна, там уже не табір. Там люди лишаються.',
      who: YUSUF,
    },
  },
  workshop: {
    why: 'Найбільша руїна біля причалу стане майстернею. Потрібні балки й парусина.',
    gives: 'ремонт корабля без дукатів: Томе латає корпус деревом із твого трюму.',
    line: {
      text: 'Дай мені дах, і твій корабель не потече ніколи.',
      who: TOME,
    },
  },
  hospital: {
    why: 'Хворим не місце в таверні. Потрібні світлі вікна й бренді для ран.',
    gives: 'ліки в дорогу за звичайною ціною.',
    line: {
      text: 'Я приймала пологи під човном. Дай мені стіл, вікно й двері, що зачиняються.',
      who: ILSE,
    },
  },
  shipyard: {
    why: 'Пісок за причалом має рівний схил. Потрібні стапель, риштування та парусина над ними.',
    gives: 'повний ремонт корпусу за пів ціни. Дерево возити не треба.',
    line: {
      text: 'Майстерня латає. Верф лікує. Різницю почуєш у першому штормі.',
      who: TOME,
    },
  },
  school: {
    why: 'Діти вчаться на сходах, а сходів уже бракує. Потрібні стіни, вікна й ситець на завіси.',
    gives: 'дах для дітей і стіл, за яким Беатріс читатиме журнал першого міста.',
    line: {
      text: 'Я навчу їх читати. А тоді вони прочитають, хто жив тут до нас.',
      who: BEATRIS,
    },
  },
  bank: {
    why: 'Гроші лежать у діжці з борошном. Потрібні грубі стіни, срібло на перший обіг і сукно на столи.',
    gives:
      'скриню під 3% на рік. Це менше, ніж за договором у чужих банках, зате забрати гроші можна будь-якого дня.',
    line: {
      text: 'Я рахувала борошно, порахую й срібло. Різниця лише в пилюці.',
      who: ILSE,
    },
  },
  fort: {
    why: 'Мис над гаванню порожній. Потрібні балки під гармати, срібло для ливарників і бренді для каменярів.',
    gives: 'гармати, які стріляють у бою в гавані. Набіг забиратиме чверть запасів, а не половину.',
    line: {
      text: 'Звідти видно весь вхід. І вхід побачить нас.',
      who: YUSUF,
    },
  },
  hall: {
    why: 'Рада досі засідає біля дзвону, і чайки мають право голосу. Потрібні балки, вікна й сукно на прапори.',
    gives: 'прапор міста над гаванню й на твоєму кораблі, залу для реліквій і стіл, де пишуть листи до корон. Таємниця втратить 10.',
    line: {
      text: 'Головою обрали мене. Я просила перерахувати, і вийшло те саме.',
      who: ILSE,
    },
  },
  mint: {
    why: 'Чужі купці лишають дванадцять різних монет, і кожна з них трохи підпиляна. Потрібні грубі стіни, піч і срібло на перше карбування.',
    gives: `власну монету. Чужі купці платитимуть за причал ${MINT_MOORING_FEE} дукатів замість ${MOORING_FEE}. Таємниця втратить 10.`,
    line: {
      text: 'На монеті буде дзвін. Томе хотів себе, але йому не вистачило підборіддя.',
      who: BEATRIS,
    },
  },
  guardship: {
    why: 'Перше місто лишило креслення, а Томе лишив собі місце на стапелі. Потрібні балки, вітрила й бренді, щоб це обговорити.',
    gives: 'сторожовий корабель у гавані. Коли прийде велика біда, він битиметься поруч із тобою.',
    line: {
      text: 'Сто років ці креслення чекали на когось упертого.',
      who: TOME,
    },
  },
  lighthouse: {
    why: 'На пагорбі стоїть підмурок старої вежі. Потрібні балки, скло для ліхтаря й олія.',
    gives: 'вежу над гаванню. Чи світити в ній, вирішиш ти, і передумати можна будь-коли.',
    line: {
      text: 'Мій брат загинув біля темного берега. Збудуймо хоча б вежу.',
      who: YUSUF,
    },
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
    case 'ending':
      return ENDING_NAME[event.ending]
    case 'purse':
      return 'Гроші від міста'
    case 'landing':
      return 'Повернення'
    case 'built':
      return BUILDINGS[event.building].name
    case 'winter':
      return 'Перша зима'
    case 'founding':
      return event.name
    case 'town':
      return 'Містечко'
    case 'port':
      return 'Порт'
    case 'city':
      return 'Вільне місто'
    case 'seal':
      return `Печатка ${CROWN_NAME[event.crown]}`
    case 'bell':
    case 'fallen':
    case 'dawn':
      return 'Ніч дзвону'
    case 'dues':
      return 'Плата за причал'
    case 'request':
      return 'Прохання виконано'
    case 'boat':
      return 'Човен із туману'
    case 'settlers':
    case 'newcomers':
      return 'Нові люди'
    case 'merchant':
      return 'Чужий купець'
    case 'lamp':
      return 'Маяк'
    case 'kruk':
    case 'answer':
      return 'Мартен Крук'
    case 'held':
      return 'Бій у гавані'
    case 'raid':
      return 'Набіг'
    case 'pieter':
      return 'Кривий Пітер'
    case 'trace':
    case 'deal':
      return 'Дон Енріке'
    case 'cleared':
    case 'find':
      return PLACE_TEXT[event.place].name
    case 'page':
      return `Сторінка ${pageNumber(event.page)}: ${PAGE_TEXT[event.page].title}`
  }
}

const BUILT_NEWS: Record<BuildingId, string> = {
  well: 'Криниця готова. Вода холодна й прісна, черга з кухлями стояла до вечора.',
  store: 'Склад під дахом. Томе прибив останню дошку й заснув просто на ній.',
  garden: 'Городи зійшли. Беатріс поставила опудало, але чайки його не бояться.',
  market: 'Ринок відкрито. Першого дня продали все, навіть ятку.',
  tavern: 'У таверні світиться. Музики знають три пісні, і всі три сумні.',
  workshop: 'Майстерня під дахом. Томе ночує біля верстата й каже, що так швидше.',
  hospital: 'Лікарню відчинено. Перший хворий прийшов сам і просив не казати дружині.',
  shipyard: 'Верф готова. Томе тричі обійшов стапель і вперше за рік нічого не сказав.',
  school: 'Школу відчинено. Першим уроком Ніно пояснив Беатріс, як ловити чайок.',
  bank: 'Банк відчинено. Ілзе тричі зачинила скриню й двічі повернулася перевірити.',
  fort: 'Форт готовий. Випалили раз на пробу, і чайки образилися на все місто.',
  hall: 'Ратуша готова, над нею синій прапор із дзвоном. Його видно далеко. Юсуф каже, що надто далеко.',
  mint: 'Викарбували першу монету. Ніно купив на неї пиріг і отримав решту, теж першу.',
  guardship: 'Корабель Томе зійшов на воду. Томе зійшов разом із ним і досі не повертається на берег.',
  lighthouse: 'Вежа стоїть. Світла в ній ще немає: Юсуф хоче запалити, Ілзе не дає.',
}

const KRUK_NEWS: Record<KrukAnswer, string> = {
  harbour: 'Кораблі Крука стали біля причалу. Ілзе порахувала дітей двічі.',
  tribute: 'Крук узяв золото, перерахував і відплив. Обіцяв не поспішати назад.',
  refused: 'Крукові відмовили. Він сказав, що ще повернеться, і не збрехав.',
}

/** «12 зерна і 9 одиниць товару» */
const raidLoot = ({ grain, goods }: { grain: number; goods: number }): string =>
  [...(grain > 0 ? [`${grain} зерна`] : []), ...(goods > 0 ? [`${goods} од. товару`] : [])].join(
    ' і ',
  ) || 'самі порожні мішки'

const TRACE_NEWS: readonly string[] = [
  'Якийсь дон Енріке Салдана вколов у мапу першу шпильку. Він шукає нас, і дуже ввічливо.',
  'На мапі дона Енріке друга шпилька. Він уже розпитує в тавернах і за все платить.',
  'Третя шпилька. Біля острова ходить королівський бриг, а сам дон Енріке чекає в Севільї.',
  'Четверта шпилька. Юсуф каже придивлятися до чужих купців: один із них працює на нього.',
  'П’ята шпилька. Дон Енріке знає досить і більше не шукає. Він чекає.',
]

const DEAL_NEWS: Record<SaldanaAnswer, string> = {
  true: 'Дон Енріке дістав справжній курс, а ми шосту сторінку. Обоє сказали дякую.',
  false: 'Дон Енріке дістав хибний курс, а ми шосту сторінку. Юсуф сміявся аж до вечора.',
  none: 'Дон Енріке нічого не дістав, і ми теж. Беатріс узялася за уривки сама.',
}

export const eventNews = (event: IslandEvent): string => {
  switch (event.kind) {
    case 'ending':
      return ENDING_NEWS[event.ending]
    case 'purse':
      return `Місто відклало для тебе ${formatDucats(event.gold)}. Гроші вже в твоїй скрині.`
    case 'trace':
      return TRACE_NEWS[event.index] ?? ''
    case 'deal':
      return DEAL_NEWS[event.answer]
    case 'cleared':
      return CLEARED_NEWS[event.place]
    case 'find':
      return FIND_NEWS[event.place]
    case 'page':
      return PAGE_TEXT[event.page].lines[0] ?? ''
    case 'landing':
      return 'Вітрило першим помітив Ніно й задзвонив у дзвін. На берег збіглися всі сорок.'
    case 'built':
      return BUILT_NEWS[event.building]
    case 'winter':
      return event.isGood
        ? 'Перша зима позаду. Хліба вистачило, і ввечері біля вогню знову співають.'
        : 'Перша зима позаду. Хліба бракувало, рятувала риба. Але всі сорок тут.'
    case 'founding':
      return `Табору більше немає. Є село, і його звуть «${event.name}».`
    case 'town':
      return `«${event.name}» більше не село. Дзвонили так довго, що чайки полетіли на той бік острова.`
    case 'port':
      return `«${event.name}» тепер порт. Томе подовжив причал, і до вечора на ньому вже хтось заснув.`
    case 'city':
      return `«${event.name}» тепер вільне місто. Ілзе обрали головою ради, і першим ділом вона попросила тиші.`
    case 'seal':
      return `Під нашим листом стоїть печатка ${CROWN_NAME[event.crown]}. Беатріс поклала його між дві дошки, щоб не зім’явся.`
    case 'bell':
      return BELL_NEWS
    case 'fallen':
      return FALLEN_NEWS
    case 'dawn':
      return DAWN_NEWS[event.way]
    case 'dues':
      return `Чужі купці заплатили за причал: ${event.gold} дукатів. Ілзе перерахувала й віддала тобі.`
    case 'request':
      return requestThanks(event.index)
    case 'boat':
      return BOAT_NEWS[event.choice]
    case 'settlers':
      return `На берег зійшли нові люди: ${event.count}. Їх зустріли дзвоном і гарячим хлібом.`
    case 'newcomers':
      return `Поки тебе не було, острів знайшли самі й лишилися: ${event.count}. Ілзе питає, хто наступний.`
    case 'merchant':
      return `У гавані чужий купець, привіз ${GOOD_BROUGHT[event.goodId] ?? 'рідкісний товар'}. Питав, як зветься місто, і записав.`
    case 'lamp':
      return event.state === 'lit'
        ? 'Маяк засвітили. Юсуф просидів угорі до ранку й нікого не пустив помагати.'
        : 'Берег лишився темним. У вежу піднялися дозорці з Юсуфовою трубою.'
    case 'kruk':
      return 'У бухті став фрегат під чорним прапором. Його капітан хоче говорити лише з тобою.'
    case 'answer':
      return KRUK_NEWS[event.choice]
    case 'held':
      return 'Гавань вистояла. Дзвонили до півночі, а Ніно зібрав повне відро картечі.'
    case 'raid':
      return `Приходив Крук. Люди перечекали в горах, усі живі. Зі складів забрали ${raidLoot(event)}.`
    case 'pieter':
      return event.state === 'repaid'
        ? 'Пітер віддав борг і цілий вечір сидів тверезий. Таверна занепокоєна.'
        : 'Пітер повернувся до Крука. На столі лишив кухоль і вибачення.'
  }
}

/** What each request is for, in the asker's own words. */
const REQUEST_TEXT: readonly string[] = [
  'До весни далеко, а діти худі. Привези риби, і я перестану рахувати їм ребра.',
  'Я вчу дітей читати під парусиною. Коли дме, літери тікають. Треба сукна на стіни.',
  'Ночами я ставлю каганець на скелі. Маленький, щоб бачили лише свої. Олія скінчилася.',
  'Першу хату здано. За звичаєм теслі треба налити, а нічого.',
  'Ніно виповнюється десять. Про пиріг розмови вже весь тиждень. Мені потрібен цукор.',
  'Зводимо дах над новою вулицею. Одного барила на всіх уже не вистачить.',
  'Лоцман без скла бачить лише до мису. Зроблю підзорну трубу, і не одну.',
  'Вчора привезли людей із гарячкою. Потрібне бренді, щоб промивати рани.',
  'Яблука вродили вперше. Якщо буде цукор, узимку в кожній хаті буде варення.',
  'Нас уже стільки, що я не знаю всіх на ім’я. Тож хай хоч руки миють. Привези мила.',
]

const REQUEST_THANKS: readonly string[] = [
  'Риби вистачило всім. Ілзе більше не рахує дітям ребра.',
  'У школи тепер є стіни. Перше слово, яке всі написали, було «чайка».',
  'Каганець на скелі знову світить. Його видно лише тому, хто знає, куди дивитися.',
  'Томе випив за хату, за дах і за кожну дошку окремо.',
  'Пиріг був завбільшки з бочку. Ніно просить передати, що десять краще, ніж дев’ять.',
  'Дах над новою вулицею стоїть рівно. Томе після нього стояв не дуже.',
  'Юсуф роздав труби дозорцям. Тепер усі знають, що їсть кіт на тому боці бухти.',
  'Гарячка минула. Беатріс каже, що врятувало бренді, а хворі кажуть, що Беатріс.',
  'Варення зварили на цілу зиму. До вечора лишилося на пів зими.',
  'Мило роздали. Ніно миє руки двічі на день і вимагає, щоб це записали в журнал.',
]

/** After the first ten the council of the free city asks in a circle, and thanks in one. */
const inCircle = (first: readonly string[], round: readonly string[], index: number): string =>
  first[index] ?? round[(index - first.length) % round.length] ?? ''

export const requestText = (index: number): string => inCircle(REQUEST_TEXT, COUNCIL_ASKS, index)

const requestThanks = (index: number): string => inCircle(REQUEST_THANKS, COUNCIL_THANKS, index)

export const BOAT_TEXT = {
  title: 'Човен із туману',
  lines: [
    'Уночі до причалу прибило рибальський човен. П’ятеро з Мадейри, збилися з курсу й четвертий день без води.',
    'Їх нагодували. Тепер вони знають, що острів є, і питають, чи можна додому.',
  ],
  note: 'Це згадають, коли про острів почнуть питати.',
} as const

export const BOAT_OPTIONS: Record<BoatChoice, { label: string; note: string }> = {
  stay: { label: 'Запросити лишитися', note: `Ще ${BOAT_CREW} людей у селі` },
  oath: {
    label: 'Відпустити під слово',
    note: `Лишать ${BOAT_FISH} риби на ринок`,
  },
  silver: { label: 'Заплатити за мовчання', note: `${BOAT_SILVER} дукатів` },
}

const BOAT_NEWS: Record<BoatChoice, string> = {
  stay: 'П’ятеро рибалок лишилися. Човен перефарбували, щоб його не впізнали.',
  oath: 'Рибалки присягнули мовчати й попливли додому. Ілзе довго дивилася їм услід.',
  silver: 'Рибалки взяли срібло й попливли. Срібло мовчить, доки не скінчиться.',
}

const cityLine = (village: Village): Line => {
  if (areGoalsMet(village))
    return { text: 'Усе готово. Дзвін зачекає, доки ти скажеш.', who: ILSE_HEAD }
  if (hasCityFlag(village) && village.people >= 2500)
    return { text: 'Прапор видно з моря. Тепер на нас дивляться всі, тож тримаймо спину.', who: YUSUF }
  if (village.people < 2500)
    return { text: 'Рада просить три справи. Я просила одну, але мене переголосували.', who: ILSE_HEAD }
  return { text: 'У школі вже два класи. Другий відкрили, щоб сховатися від першого.', who: BEATRIS }
}

const portLine = (village: Village): Line => {
  if (areGoalsMet(village))
    return { text: 'Нас уже не сховаєш. Лишилося вирішити, ким ми станемо.', who: YUSUF }
  if (village.people < 800)
    return { text: 'Доми стоять, а вікна темні. Клич людей, місця вистачить.', who: ILSE }
  return { text: 'Томе вивчив трьох учнів. Тепер бурчать усі четверо.', who: BEATRIS }
}

const townLine = (village: Village): Line => {
  if (village.town?.port?.city) return cityLine(village)
  if (village.town?.port) return portLine(village)
  if (areGoalsMet(village))
    return { text: 'До нас тепер питають дорогу. Мене це тішить і лякає.', who: ILSE }
  if (village.people < 220)
    return { text: 'Вулиці вже є, а сусідів ще бракує. Клич цілими родинами.', who: ILSE }
  return { text: 'Учора двоє заблукали між складом і ринком. Треба вивісок.', who: BEATRIS }
}

const villageLine = (village: Village): Line => {
  const ending = endingOf(village)?.kind
  if (ending) return ENDING_LINE[ending]
  if (village.town) return townLine(village)
  if (village.people < 60) return { text: 'Нас мало, а хат уже більше. Привозь людей.', who: ILSE }
  if (areGoalsMet(village))
    return {
      text: 'Учора хтось заблукав між хатами. Ото вже справжнє місто.',
      who: YUSUF,
    }
  return {
    text: 'Дзвонимо двічі на день. Перший раз усі вже й самі прокидаються.',
    who: BEATRIS,
  }
}

/** «25 риби» */
export const goodAmount = (goodId: GoodId, units: number): string => listGoods([{ goodId, units }])

/** The name as it fits a narrow row of the market. */
export const goodName = (goodId: GoodId): string =>
  goodId === 'oliveOil' ? 'Олія' : GOODS[goodId].name

/** What someone in the camp says today, by how things stand. */
export const campLine = (island: Island): Line => {
  if (island.village && grainDays(island) > 0) return villageLine(island.village)
  if (grainDays(island) === 0 && island.village && endingOf(island.village)?.kind === 'governor')
    return { text: 'Сьогодні знову риба. Солдати ображені, а люди звикли.', who: TOME }
  if (grainDays(island) === 0)
    return { text: 'Сьогодні знову риба. Діти питають, коли буде хліб.', who: ILSE }
  if (isCampComplete(island))
    return { text: 'Це вже не табір. Час думати, як назвати місто.', who: ILSE }
  const isWorking = BUILDING_IDS.some((id) => island.sites[id].daysLeft !== undefined)
  if (isWorking) return { text: 'Дошки сухі, руки є. Не заважай, і все буде рівно.', who: TOME }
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

export type Letter = {
  title: string
  lines: readonly string[]
  button: string
  /** Who signed it, when it was not Ilse. */
  from?: string
}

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
  if (letter === 'name')
    return {
      title: 'Лист з острова',
      lines: [
        'Зима минула, а ми ні. Криниця, склад, городи: наметів уже соромно.',
        'Учора сперечалися, як нас звати. Дійшло до відер. Приїзди й вирішуй.',
        'І якщо зустрінеш людей, яким нікуди йти, скажи, що тепер є куди.',
      ],
      button: 'Сховати листа',
    }
  if (letter === 'town')
    return {
      title: 'Лист з острова',
      lines: [
        'Хат більше, ніж місця між ними. Учора сусіди сперечалися через тінь від чужого даху.',
        'Томе розмітив нові вулиці кілочками. Ніно їх повисмикував, тож Томе розмітив знову.',
        'Кажуть, це вже не село. Приїзди й скажи це при всіх.',
      ],
      button: 'Сховати листа',
    }
  if (letter === 'port')
    return {
      title: 'Лист з острова',
      lines: [
        'Уранці біля причалу стояли два чужі кораблі. Третьому місця не стало, він образився.',
        'Томе каже, що причал можна подовжити. Він каже це вже тиждень, із дошкою в руках.',
        'Ілзе питає, як тепер зватися: містечко з причалом чи порт. Приїзди й вирішуй.',
      ],
      button: 'Сховати листа',
    }
  if (letter === 'city')
    return {
      title: 'Лист з острова',
      lines: [
        'Вулиці треба якось називати. Поки що вони звуться «та», «друга» й «де Томе впав».',
        'Нас півтори тисячі. Є школа, банк і форт, а короля немає. Усі чекають, коли хтось скаже це вголос.',
        'Кажуть, вільне місто починається зі слова. Приїзди, скажеш його ти.',
      ],
      button: 'Сховати листа',
    }
  if (letter === 'saldana') {
    const saldana = island.village && saldanaOf(island.village)
    const trace = saldana?.traces[saldana.lettersRead]
    if (saldana && trace) return saldanaLetter(saldana.lettersRead, trace)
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
