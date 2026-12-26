import {
  BELL_WARNING_DAYS,
  CASKET_GOLD,
  DRAUGHT_REPAIR_SHARE,
  JOURNAL_PAGE_IDS,
  OVEN_SAVING,
  type JournalPageId,
  type QuarterPlaceId,
} from '../../data/oldQuarter.ts'
import { RAID_WARNING_DAYS } from '../../data/raiders.ts'
import { TOWN_REPAIR_SHARE } from '../../data/town.ts'
import type { ResidentId } from '../../data/village.ts'
import { formatAmount, formatDays } from '../format.ts'
import { SIXTH_PAGE } from './saldanaText.ts'

/** The first town in words: its houses, what lies in them and the founder's journal. */

const share = (part: number): string => `${Math.round(part * 100)}%`

/** What somebody says of a thing, and who. */
export type Remark = { text: string; who: ResidentId }

export type PlaceText = {
  name: string
  /** The house as the object of a verb: «Розчистити пекарню». */
  what: string
  /** Said of the house before anybody has been inside. */
  about: Remark
  find: {
    name: string
    remark: Remark
    button: string
    /** What it gives, for good. */
    gives: string
  }
  curio: { name: string; remark: Remark }
}

export const PLACE_TEXT: Record<QuarterPlaceId, PlaceText> = {
  belfry: {
    name: 'Дзвіниця',
    what: 'дзвіницю',
    about: { text: 'Дзвін висить, а дзвонити нікому. Це треба виправити.', who: 'ilse' },
    find: {
      name: 'Мотузка',
      remark: { text: 'Міцна. Протягнемо до вежі, і дозорці розбудять навіть Томе.', who: 'yusuf' },
      button: 'Протягти до вежі',
      gives: `Про набіг знатимуть за ${formatDays(BELL_WARNING_DAYS)}, а не за ${RAID_WARNING_DAYS}.`,
    },
    curio: {
      name: 'Гніздо',
      remark: {
        text: 'Чайка поцупила срібну ложку. Судячи з візерунка, років сто тому.',
        who: 'beatris',
      },
    },
  },
  bakery: {
    name: 'Пекарня',
    what: 'пекарню',
    about: { text: 'Досі пахне хлібом. Або це я просто голодна.', who: 'ilse' },
    find: {
      name: 'Піч',
      remark: { text: 'Тяга така, що капелюх забрало. Ось як треба класти печі.', who: 'tome' },
      button: 'Розпалити печі',
      gives: `Хліба йтиме на ${share(OVEN_SAVING)} менше.`,
    },
    curio: {
      name: 'Хлібина',
      remark: { text: 'Постукав нею по столу. Хлібина ціла, стіл лагоджу.', who: 'tome' },
    },
  },
  pilot: {
    name: 'Дім лоцмана',
    what: 'дім лоцмана',
    about: {
      text: 'Тут жила людина, яка знала туман краще за мене. Заходжу без черевиків.',
      who: 'yusuf',
    },
    find: {
      name: 'Мапа течій',
      remark: { text: 'Течія сама несе до бухти. А я стільки років веслував проти.', who: 'yusuf' },
      button: 'Забрати мапу',
      gives: 'Останні милі до острова корабель проходить швидше навіть без маяка.',
    },
    curio: {
      name: 'Підзорна труба',
      remark: {
        text: 'Скла немає, зате всередині живе краб. Він теж дивиться на море.',
        who: 'yusuf',
      },
    },
  },
  dock: {
    name: 'Старий док',
    what: 'старий док',
    about: { text: 'Ребра корабля стоять, ніби тесля вийшов на обід. На сто років.', who: 'tome' },
    find: {
      name: 'Креслення',
      remark: { text: 'Тут усе, чого мене не вчили. Не кажи нікому, що я плакав.', who: 'tome' },
      button: 'Віддати Томе',
      gives: `Верф на острові лагодитиме за ${share(DRAUGHT_REPAIR_SHARE)} звичайної ціни, а не за ${share(TOWN_REPAIR_SHARE)}.`,
    },
    curio: {
      name: 'Кораблик',
      remark: { text: 'На борту вирізано «Фрегат». Він завдовжки з долоню.', who: 'beatris' },
    },
  },
  founder: {
    name: 'Дім засновника',
    what: 'дім засновника',
    about: { text: 'Найбільший дім і єдиний замок на все місто. Дивно, правда?', who: 'ilse' },
    find: {
      name: 'Скринька',
      remark: {
        text: 'Перерахувала двічі. Гербове срібло, і жодної монети не витрачено.',
        who: 'ilse',
      },
      button: `Забрати ${formatAmount(CASKET_GOLD)} дукатів`,
      gives: `${formatAmount(CASKET_GOLD)} дукатів у твоєму гаманці.`,
    },
    curio: {
      name: 'Портрет',
      remark: { text: 'Обличчя зішкребли ножем. Хтось дуже старався.', who: 'beatris' },
    },
  },
}

export type PageText = { title: string; lines: readonly string[] }

/** The founder's journal, page by page, as Beatris reads it out. */
export const PAGE_TEXT: Record<JournalPageId, PageText> = {
  belfry: {
    title: 'Перша зима',
    lines: [
      '«Нас тридцять один, а дах один на всіх. Дзвін із корабля повісили на ялині: хай хоч чайки знають, що ми тут.»',
      '«Щоночі дзвонимо в туман. На сьому ніч на цей дзвін вийшов човен, який ми вже оплакали.»',
    ],
  },
  bakery: {
    title: 'Місто росте',
    lines: [
      '«Триста душ і три печі. Пекар просить четверту й каже слово „місто“. Я досі кажу „табір“, бо так не страшно.»',
      '«Сьогодні народилася дівчинка. Перша, хто не знає іншого дому.»',
    ],
  },
  pilot: {
    title: 'Дорога крізь туман',
    lines: [
      '«Течія сама несе до бухти, якщо останні двадцять миль вірити їй, а не компасу.»',
      '«Лоцман просить цього не записувати. Я записую. Місту потрібні кораблі, а кораблям потрібна дорога.»',
    ],
  },
  dock: {
    title: 'Кораблі на продаж',
    lines: [
      '«Продали в Лісабоні наш четвертий корабель. За нього дали більше, ніж за рік риби.»',
      '«Покупці питають, де росте такий добрий ліс. Я усміхаюся. Щоразу питають трохи голосніше.»',
    ],
  },
  founder: {
    title: 'Лист від короля',
    lines: [
      '«Нас триста дванадцять, і хліба до весни. Сьогодні прийшов лист від короля. Він знає про кораблі, про дзвін і навіть про пекаря.»',
      '«Пише дуже чемно. Обіцяє захист, титул і дім у Севільї. Просить лише підпис.»',
    ],
  },
  deal: { title: 'Угода', lines: SIXTH_PAGE },
}

export const pageNumber = (page: JournalPageId): number => JOURNAL_PAGE_IDS.indexOf(page) + 1

/** Beatris on what has been read so far, by how many pages. */
export const JOURNAL_LINE: readonly string[] = [
  'Хтось писав тут рівним почерком і дуже поспішав. Принеси сторінки, я розберу.',
  'Вони теж почали з дзвону. Нікому не кажи, але мені трохи моторошно.',
  'Читаю дітям на ніч. Вони питають, чим закінчилося, а я не знаю.',
  'Юсуф переписав собі пів сторінки. Каже, що для порівняння.',
  'Місто не потонуло й не згоріло. Тоді куди всі поділися?',
  'Лишилося одне запитання. Боюся, відповідь на нього коротка.',
  'Тепер ми знаємо все. Місто не зникло, його продали. Запам’ятай цей почерк.',
]

export const CLEARED_NEWS: Record<QuarterPlaceId, string> = {
  belfry: 'Дзвіницю розчистили. Усередині темно, а нагорі хтось лопоче крилами.',
  bakery: 'Пекарню розчистили. Під камінням цілі печі, і Ілзе вже закотила рукави.',
  pilot: 'Дім лоцмана розчистили. Юсуф стоїть на порозі й чекає на тебе з ліхтарем.',
  dock: 'Старий док розчистили. Томе зазирнув у темряву й зняв капелюха.',
  founder:
    'Дім засновника розчистили. Замок відчинився з першого разу, і це нікому не сподобалося.',
}

export const FIND_NEWS: Record<QuarterPlaceId, string> = {
  belfry: 'Від дзвіниці до вежі протягли мотузку. Дозорці вже двічі дзвонили на вечерю.',
  bakery: 'Старі печі знову гріють. Перша хлібина згоріла, друга не дожила до столу.',
  pilot: 'Знайшли мапу течій. Юсуф спить із нею під подушкою.',
  dock: 'Томе дістав старе креслення. Два дні ні з ким не говорив, потім почав співати.',
  founder: `У домі засновника знайшли скриньку, а в ній ${formatAmount(CASKET_GOLD)} дукатів.`,
}
