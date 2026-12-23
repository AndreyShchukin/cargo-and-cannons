import {
  COLLECTION,
  COLLECTOR_NICKNAME,
  FIRST_WIN_XP,
  PORT_GAME,
  PRICES_STAKE,
  PURSE_PER_DAY,
  RIVAL_SKILLS,
  RIVALS,
  STAKES,
  TABLE_PURSE,
  TAVERN_GAME_IDS,
  TAVERN_GAMES,
  familyOf,
  type TavernGameId,
} from '../../data/tavernGames.ts'
import { TRICTRAC_DOUBLINGS } from '../../data/boardGames.ts'
import { PORT_IDS, PORTS } from '../../data/ports.ts'
import type { Article, LinkRow, Tip } from './types.ts'

type GameStory = {
  /** What kind of game it is, for the list. */
  note: string
  group: (typeof GROUPS)[number]
  about: string
  /** Advice, not rules: the rules stand below in full. */
  tips: readonly Tip[]
}

const GROUPS = [
  'Дошки',
  'Сівба',
  'Перегони',
  'Влучність і спритність',
  'Кості, пальці й карти',
] as const

const STORIES = {
  alquerque: {
    note: 'предок шашок',
    group: 'Дошки',
    about: 'Дві дюжини фішок на тісній дошці. Бити обов’язково, тож суперника можна заманити.',
    tips: [
      { icon: 'warning', title: 'Не лишай дірок', text: 'Фішку з вільною точкою позаду зіб’ють.' },
      { icon: 'star', title: 'Жертвуй одну', text: 'Віддай фішку, якщо у відповідь забереш дві.' },
    ],
  },
  mill: {
    note: 'три в ряд',
    group: 'Дошки',
    about: 'Збери три фішки в ряд і зніми чужу. Млинок можна розмикати й замикати знову.',
    tips: [
      { icon: 'star', title: 'Подвійний млинок', text: 'Одна фішка між двома рядами б’є щоходу.' },
      { icon: 'warning', title: 'Не затисни себе', text: 'Без жодного ходу партію програно.' },
    ],
  },
  tablut: {
    note: 'облога короля',
    group: 'Дошки',
    about: 'Король з охороною проривається до краю, нападники його оточують. Сили нерівні.',
    tips: [
      {
        icon: 'pennant',
        title: 'За короля',
        text: 'Відкрий два шляхи до краю: обидва не закрити.',
      },
      { icon: 'anchor', title: 'За нападників', text: 'Спершу став заслони далі, а тоді стискай.' },
    ],
  },
  rimau: {
    note: 'двоє тигрів і натовп',
    group: 'Дошки',
    about: 'Тигри стрибають через поодиноких людей, а люди стають парами й замикають їх.',
    tips: [
      { icon: 'sailor', title: 'За людей', text: 'Дві людини поруч на лінії захищають одна одну.' },
      { icon: 'star', title: 'За тигрів', text: 'Їж, поки люди ще виходять на дошку.' },
    ],
  },
  mangala: {
    note: 'камінці по ямках',
    group: 'Сівба',
    about: 'Візьми камінці з ямки й розсій по колу. Останній камінець вирішує, чи буде здобич.',
    tips: [
      { icon: 'scales', title: 'Лічи до кінця', text: 'Торкни ямку: побачиш, де впаде останній.' },
      {
        icon: 'warning',
        title: 'Дивись і на свої',
        text: 'Здобич беруть на будь-якому боці дошки.',
      },
    ],
  },
  oware: {
    note: 'мангала Золотого Берега',
    group: 'Сівба',
    about: 'Насіння беруть лише на чужому боці, та суперника не можна лишити голодним.',
    tips: [
      {
        icon: 'warning',
        title: 'Бережи малі ямки',
        text: 'Ямка з одним чи двома зернами під ударом.',
      },
      { icon: 'cask', title: 'Збирай велику', text: 'З повної ямки сівба дістає далеко за ряд.' },
    ],
  },
  sungka: {
    note: 'мушлі у скарбничку',
    group: 'Сівба',
    about: 'Філіппінська сівба зі скарбничкою. Вдала сівба триває кілька кіл поспіль.',
    tips: [
      { icon: 'star', title: 'Ходи ще раз', text: 'Останню мушлю клади у свою скарбничку.' },
      { icon: 'chest', title: 'Порожня ямка', text: 'Закінчи в ній навпроти повної чужої.' },
    ],
  },
  mpale: {
    note: 'чотири ряди ямок',
    group: 'Сівба',
    about: 'Кожен сіє лише по своїх двох рядах, а здобич бере в сусідніх чужих.',
    tips: [
      { icon: 'scales', title: 'Внутрішній ряд', text: 'Лише звідти беруть чуже насіння.' },
      { icon: 'warning', title: 'Не дроби', text: 'З поодиноких насінин майже не походиш.' },
    ],
  },
  trictrac: {
    note: 'шашки й подвоєння',
    group: 'Перегони',
    about: 'Перегони шашок за кидками костей. Посеред партії можна подвоїти ставку.',
    tips: [
      { icon: 'anchor', title: 'Став по дві', text: 'Самотню шашку зіб’ють, пару ні.' },
      {
        icon: 'coin',
        title: 'Подвоюй попереду',
        text: `До ${TRICTRAC_DOUBLINGS} подвоєнь за партію. Суперник може здатися.`,
      },
    ],
  },
  pachisi: {
    note: 'хрест і мушлі каурі',
    group: 'Перегони',
    about: 'Фішки обходять хрест і вертаються додому. У фортецях їх не зачепити.',
    tips: [
      { icon: 'anchor', title: 'Фортеці', text: 'Ставай на клітинки з хрестиком.' },
      {
        icon: 'hourglass',
        title: 'Перечекай',
        text: 'Хід можна пропустити, якщо далі небезпечно.',
      },
    ],
  },
  patolli: {
    note: 'перегони за боби какао',
    group: 'Перегони',
    about:
      'Ацтекські перегони, де платять за все: за порожній кидок, збиту фішку, погану клітинку.',
    tips: [
      { icon: 'warning', title: 'Трикутники', text: 'Плануй так, щоб не мусити на них ставати.' },
      {
        icon: 'star',
        title: 'Дар бога',
        text: 'Перший, хто обійшов усіма, забирає всі боби з чаші.',
      },
    ],
  },
  shoveGroat: {
    note: 'монети по дошці',
    group: 'Влучність і спритність',
    about: 'Пускай монети так, щоб вони спинилися рівно між лініями.',
    tips: [
      {
        icon: 'dividers',
        title: 'Не поспішай',
        text: 'Середня смуга найдорожча, та лінія не дає нічого.',
      },
      { icon: 'cannon', title: 'Вибивай', text: 'Чужу монету можна зіштовхнути зі смуги.' },
    ],
  },
  trouMadame: {
    note: 'кулі у ворота',
    group: 'Влучність і спритність',
    about: 'Коти кулі в пронумеровані ворота. Куля в них лишається і закриває шлях іншим.',
    tips: [
      { icon: 'dividers', title: 'Котись м’яко', text: 'Сильний кидок менш точний.' },
      { icon: 'warning', title: 'Не допомагай', text: 'Чужа куля, яку ти забив, дає очки йому.' },
    ],
  },
  bikkelen: {
    note: 'кісточки й м’ячик',
    group: 'Влучність і спритність',
    about: 'Поки м’ячик летить, згрібай кісточки й устигни його зловити.',
    tips: [
      {
        icon: 'hourglass',
        title: 'Знай міру',
        text: 'Зайва кісточка може коштувати всього кидка.',
      },
      { icon: 'star', title: 'Бери сусідні', text: 'Близькі кісточки згрібаєш швидше.' },
    ],
  },
  morra: {
    note: 'пальці й погляд',
    group: 'Кості, пальці й карти',
    about: 'Вгадай суму пальців на двох руках. Суперник видає себе поглядом, але й дурить.',
    tips: [
      {
        icon: 'dividers',
        title: 'Стеж за поглядом',
        text: 'Унизу видно останні погляди й пальці.',
      },
      { icon: 'warning', title: 'Не повторюйся', text: 'Добрий гравець помітить твою звичку.' },
    ],
  },
  zara: {
    note: 'три кості й сума',
    group: 'Кості, пальці й карти',
    about: 'Назви суму трьох костей, кинь і виріши: забрати очки чи ризикнути ще раз.',
    tips: [
      { icon: 'scales', title: 'Середні суми', text: 'Випадають частіше, але й дають менше.' },
      { icon: 'coin', title: 'Вчасно забери', text: 'Промах забирає всі очки цього ходу.' },
    ],
  },
  sevens: {
    note: 'кімнати від 2 до 12',
    group: 'Кості, пальці й карти',
    about: 'Дві кості показують кімнату: порожня бере фішку, повна віддає.',
    tips: [
      { icon: 'chest', title: 'Сімка росте', text: 'Віддає вона лише на дванадцятці.' },
      {
        icon: 'hourglass',
        title: 'Спинися вчасно',
        text: 'Що більше кімнат зайнято, то вигідніше кидати.',
      },
    ],
  },
  karuta: {
    note: 'карти з драконами',
    group: 'Кості, пальці й карти',
    about: 'Пообіцяй, скільки взяток візьмеш, і візьми рівно стільки. Зайва взятка теж шкодить.',
    tips: [
      {
        icon: 'star',
        title: 'Точність подвоює',
        text: 'Три з трьох дають 6 очок, чотири з трьох лише 4.',
      },
      { icon: 'warning', title: 'Чаші й монети', text: 'Тут двійка старша за дев’ятку.' },
    ],
  },
} as const satisfies Record<TavernGameId, GameStory>

const portsOf = (id: TavernGameId): LinkRow => ({
  label: 'Де грають',
  links: PORT_IDS.filter((portId) => PORT_GAME[portId] === id).map((portId) => ({
    name: PORTS[portId].name,
    to: { chapter: 'ports', article: portId },
  })),
})

/** The other games of its family, won together with it. */
const kinOf = (id: TavernGameId): LinkRow => ({
  label: 'Рідня: одна дошка в колекції',
  links: TAVERN_GAME_IDS.filter((each) => each !== id && familyOf(each) === familyOf(id)).map(
    (each) => ({ name: TAVERN_GAMES[each].name, to: { chapter: 'games', article: each } }),
  ),
})

const EVENING = {
  name: 'Ігровий стіл',
  to: { chapter: 'games', article: 'gaming-table' },
} as const

const gameArticle = (id: TavernGameId): Article => {
  const { note, group, about, tips }: GameStory = STORIES[id]
  const { name, origin, rules } = TAVERN_GAMES[id]
  return {
    id,
    name,
    note,
    group,
    picture: { kind: 'game', gameId: id },
    about,
    stats: [],
    links: [portsOf(id), kinOf(id), { label: 'Ставки й нагороди', links: [EVENING] }],
    tips,
    rules,
    details: [],
    history: origin,
  }
}

const TABLE: Article = {
  id: 'gaming-table',
  name: EVENING.name,
  note: 'ставки, суперники, нагороди',
  group: 'Як грати',
  picture: { kind: 'place', place: 'tavern' },
  about:
    'У таверні можна сісти за гру з моряком. У різних краях грають у різне: що саме, видно в статті порту.',
  stats: [
    { icon: 'coin', label: 'Ставки, дук.', value: STAKES.join(', ') },
    { icon: 'star', label: 'Ігор', value: String(TAVERN_GAME_IDS.length) },
    { icon: 'chest', label: 'Перша перемога', value: `+${FIRST_WIN_XP} досвіду` },
  ],
  tips: [
    {
      icon: 'scroll',
      title: 'Перша партія безплатна',
      text: 'Нову гру показує юнга, з порадами до кожного ходу.',
    },
    {
      icon: 'coin',
      title: 'Виграш на вибір',
      text: 'Гроші, ціни його рідного порту або сам моряк у твою команду.',
    },
    {
      icon: 'warning',
      title: 'Не вставай посеред партії',
      text: 'Хто пішов раніше, той віддає ставку.',
    },
    {
      icon: 'hourglass',
      title: 'Починаєте по черзі',
      text: 'Одну партію відкриває суперник, наступну ти, якщо правила гри не кажуть інакше.',
    },
  ],
  list: {
    title: 'Хто сидить за столом',
    items: RIVAL_SKILLS.map((skill) => ({ name: RIVALS[skill].name, text: RIVALS[skill].note })),
  },
  details: [
    {
      label: 'Гаманець столу',
      text: `У моряків ${TABLE_PURSE} дукатів. Після твоїх виграшів додається по ${PURSE_PER_DAY} на день.`,
    },
    {
      label: 'Ціни замість грошей',
      text: `Лише за ставки від ${PRICES_STAKE} дукатів. Ціни записуються, як куплена чутка.`,
    },
    { label: 'Моряк у команду', text: 'Можна взяти за будь-яку ставку, якщо на кораблі є місце.' },
    {
      label: 'Колекція',
      text: `Перша перемога в грі дає її дошку й ${FIRST_WIN_XP} досвіду. Усього дощок ${COLLECTION.length}: рідні ігри рахуються за одну.`,
    },
    {
      label: 'Прізвисько',
      text: `Хто зібрав усі дошки, того моряки звуть «${COLLECTOR_NICKNAME}». Прізвисько видно на картці капітана.`,
    },
    {
      label: 'Збереження',
      text: 'Партія зберігається після кожного ходу. Після перерви продовжиш із того самого місця.',
    },
  ],
}

/** The gaming table first, then the games by kind. */
export const GAME_ARTICLES: readonly Article[] = [
  TABLE,
  ...GROUPS.flatMap((group) =>
    TAVERN_GAME_IDS.filter((id) => STORIES[id].group === group).map(gameArticle),
  ),
]
